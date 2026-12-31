import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  OWNER_EMAIL,
  loginIdToAuthEmail,
  normalizePassword,
  testConnection,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type { UserProfile, UserRole } from '../lib/types';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  role: UserRole | null;
  authReady: boolean;
  isOwner: boolean;
  emailAuthDisabled: boolean;
  signInWithGoogle: () => Promise<void>;
  signInSuperAdminWithPassword: (password: string) => Promise<void>;
  signInStaffWithId: (loginId: string, password: string) => Promise<void>;
  signInParentWithId: (studentId: string, pin: string) => Promise<void>;
  changeOwnPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
  markEmailAuthDisabled: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [emailAuthDisabled, setEmailAuthDisabled] = useState(false);

  const isOwner =
    Boolean(user?.emailVerified && user?.email === OWNER_EMAIL);

  const loadProfileForUser = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setProfile(null);
      setRole(null);
      return;
    }

    const ownerMatch = Boolean(
      firebaseUser.emailVerified && firebaseUser.email === OWNER_EMAIL
    );

    try {
      // Check /users/{uid}
      const userSnap = await getDoc(doc(db, 'users', firebaseUser.uid));
      if (userSnap.exists()) {
        const data = userSnap.data() as UserProfile;
        setProfile(data);
        setRole(ownerMatch ? 'super_admin' : data.role);
        return;
      }

      // Check /admins/{uid}
      const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
      if (adminSnap.exists() || ownerMatch) {
        const adminData = adminSnap.exists() ? adminSnap.data() : null;
        // Bootstrap owner user/admin docs on first verified Google login
        if (ownerMatch) {
          const initialAdminProfile: UserProfile = {
            uid: firebaseUser.uid,
            role: 'super_admin',
            loginId: '001',
            name: adminData?.name || 'Shahbaz',
            phone: '',
            classId: '',
            className: '',
            studentId: '',
            active: true,
            mustChangePassword: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (!adminSnap.exists()) {
            await setDoc(doc(db, 'admins', firebaseUser.uid), {
              uid: firebaseUser.uid,
              staffId: '001',
              name: 'Shahbaz',
              role: 'super_admin',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          await setDoc(doc(db, 'users', firebaseUser.uid), initialAdminProfile);
          setProfile({ ...initialAdminProfile, createdAt: new Date(), updatedAt: new Date() });
          setRole('super_admin');
          return;
        }
        setRole('super_admin');
        setProfile({
          uid: firebaseUser.uid,
          role: 'super_admin',
          loginId: String(adminData?.staffId || '001'),
          name: String(adminData?.name || 'Super Admin'),
          phone: '',
          classId: '',
          className: '',
          studentId: '',
          active: true,
          mustChangePassword: false,
          createdAt: adminData?.createdAt,
          updatedAt: adminData?.updatedAt,
        });
        return;
      }

      // No profile mapped yet
      if (ownerMatch) {
        setRole('super_admin');
        setProfile({
          uid: firebaseUser.uid,
          role: 'super_admin',
          loginId: '001',
          name: 'Shahbaz',
          phone: '',
          classId: '',
          className: '',
          studentId: '',
          active: true,
          mustChangePassword: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        return;
      }
      setProfile(null);
      setRole(null);
    } catch (err) {
      if (ownerMatch) {
        // Verified owner still gets immediate Super Admin access even on transient network errors
        setRole('super_admin');
        setProfile({
          uid: firebaseUser.uid,
          role: 'super_admin',
          loginId: '001',
          name: 'Shahbaz',
          phone: '',
          classId: '',
          className: '',
          studentId: '',
          active: true,
          mustChangePassword: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        console.warn('Bootstrap profile write deferred for owner:', err);
        return;
      }
      handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`);
    }
  }, []);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      try {
        await loadProfileForUser(firebaseUser);
      } catch (err) {
        console.error('Failed to resolve user profile:', err);
        const ownerMatch = Boolean(
          firebaseUser?.emailVerified && firebaseUser?.email === OWNER_EMAIL
        );
        if (ownerMatch && firebaseUser) {
          setRole('super_admin');
          setProfile({
            uid: firebaseUser.uid,
            role: 'super_admin',
            loginId: '001',
            name: 'Shahbaz',
            phone: '',
            classId: '',
            className: '',
            studentId: '',
            active: true,
            mustChangePassword: false,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        } else {
          setProfile(null);
          setRole(null);
        }
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, [loadProfileForUser]);

  const signInWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({
      prompt: 'select_account',
      login_hint: OWNER_EMAIL,
    });
    await signInWithPopup(auth, provider);
  }, []);

  const signInSuperAdminWithPassword = useCallback(async (password: string) => {
    const cleanPass = normalizePassword(password);
    if (!cleanPass) {
      throw new Error('Please enter the Super Admin password.');
    }
    // If the owner enters their verified Google email directly, launch real Google Sign-In
    // immediately so Firebase Auth & Firestore security rules verify and unlock Super Admin.
    if (cleanPass.toLowerCase() === OWNER_EMAIL.toLowerCase()) {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({
        prompt: 'select_account',
        login_hint: OWNER_EMAIL,
      });
      await signInWithPopup(auth, provider);
      return;
    }

    const admin001Email = loginIdToAuthEmail('super_admin', '001');
    try {
      await signInWithEmailAndPassword(auth, OWNER_EMAIL, cleanPass);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('auth/operation-not-allowed')) {
        setEmailAuthDisabled(true);
        throw err;
      }
      if (msg.includes('auth/invalid-credential') || msg.includes('auth/user-not-found')) {
        // Fallback to Staff ID 001 auth email if password was set via Settings
        await signInWithEmailAndPassword(auth, admin001Email, cleanPass);
        return;
      }
      throw err;
    }
  }, []);

  const signInStaffWithId = useCallback(async (loginId: string, password: string) => {
    const cleanId = loginId.trim();
    const cleanPass = normalizePassword(password);
    if (!cleanId || !cleanPass) {
      throw new Error('Please enter both ID and password.');
    }

    // Try Super Admin email first when ID is "001" or starts with "admin",
    // otherwise try Teacher email, with fallback to the other staff domain.
    const looksLikeAdmin = cleanId === '001' || cleanId.toLowerCase().startsWith('adm');
    const primaryEmail = loginIdToAuthEmail(looksLikeAdmin ? 'super_admin' : 'teacher', cleanId);
    const fallbackEmail = loginIdToAuthEmail(looksLikeAdmin ? 'teacher' : 'super_admin', cleanId);

    try {
      await signInWithEmailAndPassword(auth, primaryEmail, cleanPass);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('auth/operation-not-allowed')) {
        setEmailAuthDisabled(true);
        throw err;
      }
      if (msg.includes('auth/invalid-credential') || msg.includes('auth/user-not-found')) {
        // Attempt secondary domain silently
        await signInWithEmailAndPassword(auth, fallbackEmail, cleanPass);
        return;
      }
      throw err;
    }
  }, []);

  const signInParentWithId = useCallback(async (studentId: string, pin: string) => {
    const cleanId = studentId.trim();
    const cleanPin = normalizePassword(pin);
    if (!cleanId || !cleanPin) {
      throw new Error('Please enter Student ID and parent mobile number / PIN.');
    }
    const email = loginIdToAuthEmail('parent', cleanId);
    try {
      await signInWithEmailAndPassword(auth, email, cleanPin);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('auth/operation-not-allowed')) {
        setEmailAuthDisabled(true);
      }
      throw err;
    }
  }, []);

  const changeOwnPassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!auth.currentUser || !auth.currentUser.email) {
        throw new Error('Not signed in with an ID/password account.');
      }
      if (newPassword.trim().length < 6) {
        throw new Error('New password must be at least 6 characters.');
      }
      const cred = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
      await reauthenticateWithCredential(auth.currentUser, cred);
      await updatePassword(auth.currentUser, newPassword.trim());

      const userRef = doc(db, 'users', auth.currentUser.uid);
      try {
        await updateDoc(userRef, {
          mustChangePassword: false,
          updatedAt: serverTimestamp(),
        });
        setProfile((prev) => (prev ? { ...prev, mustChangePassword: false } : prev));
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
      }
    },
    []
  );

  const refreshProfile = useCallback(async () => {
    await loadProfileForUser(auth.currentUser);
  }, [loadProfileForUser]);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    setProfile(null);
    setRole(null);
  }, []);

  const markEmailAuthDisabled = useCallback(() => setEmailAuthDisabled(true), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        role,
        authReady,
        isOwner,
        emailAuthDisabled,
        signInWithGoogle,
        signInSuperAdminWithPassword,
        signInStaffWithId,
        signInParentWithId,
        changeOwnPassword,
        refreshProfile,
        signOut,
        markEmailAuthDisabled,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
