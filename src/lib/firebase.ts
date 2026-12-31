import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  type Auth,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { UserRole } from './types';

export const OWNER_EMAIL = 'shahbazdawateislami@gmail.com';
export const MADRASA_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_CONSOLE_AUTH_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

const app = getApps().find((a) => a.name === '[DEFAULT]') ?? initializeApp(firebaseConfig);

// Pass firestoreDatabaseId explicitly for Enterprise Edition databases.
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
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

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
