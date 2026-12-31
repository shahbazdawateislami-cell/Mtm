import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  type Auth,
} from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  doc,
  getDocFromServer,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { UserRole } from './types';

export const OWNER_EMAIL = 'shahbazdawateislami@gmail.com';
export const MADRASA_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_CONSOLE_AUTH_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

const app = getApps().find((a) => a.name === '[DEFAULT]') ?? initializeApp(firebaseConfig);

// Use long-polling transport with explicit databaseId so Firestore connects reliably
// in iframe / proxy environments where WebChannel streaming may stall for 10s.
function createDb(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        ignoreUndefinedProperties: true,
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createDb();
export const auth = getAuth(app);

let secondaryAppInstance: FirebaseApp | null = null;
let secondaryAuthInstance: Auth | null = null;

function getSecondaryAuth(): Auth {
  if (!secondaryAppInstance) {
    secondaryAppInstance =
      getApps().find((a) => a.name === 'secondary-account-creator') ??
      initializeApp(firebaseConfig, 'secondary-account-creator');
    secondaryAuthInstance = getAuth(secondaryAppInstance);
  }
  return secondaryAuthInstance!;
}

/**
 * Maps a human-friendly login ID (e.g. "001", "T001", "JQ-M1-001")
 * to a deterministic internal Firebase Auth email for Email/Password login.
 */
export function loginIdToAuthEmail(role: UserRole, rawId: string): string {
  const clean = rawId.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  if (!clean) return '';
  if (role === 'super_admin') return `${clean}@admin.jq-gorakhpur.app`;
  if (role === 'teacher') return `${clean}@teacher.jq-gorakhpur.app`;
  return `${clean}@parent.jq-gorakhpur.app`;
}

/**
 * Ensures a password meets Firebase Auth's 6-character minimum.
 */
export function normalizePassword(raw: string): string {
  const digits = raw.trim();
  return digits;
}

/**
 * Creates a Firebase Auth user on a secondary app instance so the currently
 * logged-in Super Admin or Teacher is NEVER signed out.
 */
export async function createAccountWithoutSignOut(
  role: UserRole,
  loginId: string,
  password: string
): Promise<{ uid: string; email: string }> {
  const email = loginIdToAuthEmail(role, loginId);
  const cleanPassword = normalizePassword(password);
  if (!email) {
    throw new Error('Invalid login ID format.');
  }
  if (cleanPassword.length < 6) {
    throw new Error('Password / mobile number must be at least 6 characters.');
  }

  const secAuth = getSecondaryAuth();
  try {
    const cred = await createUserWithEmailAndPassword(secAuth, email, cleanPassword);
    const uid = cred.user.uid;
    await firebaseSignOut(secAuth);
    return { uid, email };
  } catch (err) {
    try {
      await firebaseSignOut(secAuth);
    } catch {
      // ignore cleanup error
    }
    throw err;
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(retried = false): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    const code = typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
    if (code === 'permission-denied') {
      // Backend responded and enforced rules — connection is healthy.
      return;
    }
    const isOffline =
      code === 'unavailable' ||
      (error instanceof Error && error.message.toLowerCase().includes('offline'));
    if (isOffline && !retried) {
      await new Promise((r) => setTimeout(r, 2000));
      return testConnection(true);
    }
    if (isOffline) {
      console.warn('Firestore backend is currently unreachable. Retrying automatically when network recovers.');
    }
  }
}
