import admin from 'firebase-admin';
import { env, isFirebaseConfigured } from './env';
import { logger } from '../utils/logger';

let firestoreInstance: admin.firestore.Firestore | null = null;
let authInstance: admin.auth.Auth | null = null;
let firestoreOperational = false;
let fallbackWarned = false;

export function markFirestoreUnavailable(err?: unknown): void {
  firestoreOperational = false;
  if (!fallbackWarned) {
    fallbackWarned = true;
    logger.warn(
      'Firestore database is unavailable (for example, the (default) database has not been created yet in Firebase Console). Falling back cleanly to local in-memory persistence.',
      {
        error: err instanceof Error ? err.message : String(err || ''),
      },
    );
  }
}

if (isFirebaseConfigured && env.NODE_ENV !== 'test') {
  try {
    if (admin.apps.length === 0) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: env.FIREBASE_PROJECT_ID,
          clientEmail: env.FIREBASE_CLIENT_EMAIL,
          privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        }),
      });
    }
    firestoreInstance = admin.firestore();
    authInstance = admin.auth();
    firestoreOperational = true;
    logger.info('Firebase Admin SDK initialized with Firestore persistence.');

    // Verify the Firestore (default) database exists so first user login never fails with 5 NOT_FOUND
    void firestoreInstance
      .collection('_healthcheck')
      .limit(1)
      .get()
      .catch((err) => {
        markFirestoreUnavailable(err);
      });
  } catch (err) {
    logger.error('Failed to initialize Firebase Admin SDK; falling back to local dev store.', {
      error: err instanceof Error ? err.message : String(err),
    });
    firestoreInstance = null;
    authInstance = null;
    firestoreOperational = false;
  }
} else {
  logger.warn(
    'Firebase Admin credentials not configured. Using local in-memory store for development/demo mode.',
  );
}

export function isFirestoreAvailable(): boolean {
  return Boolean(firestoreInstance && firestoreOperational);
}

export async function withFirestoreFallback<T>(
  firestoreOp: (firestore: admin.firestore.Firestore) => Promise<T>,
  localFallback: () => T | Promise<T>,
): Promise<T> {
  if (firestoreInstance && firestoreOperational) {
    try {
      return await firestoreOp(firestoreInstance);
    } catch (err: any) {
      const code = err?.code;
      const msg = typeof err?.message === 'string' ? err.message : '';
      if (
        code === 5 ||
        code === 7 ||
        code === 14 ||
        /NOT_FOUND|PERMISSION_DENIED|UNAVAILABLE/i.test(msg)
      ) {
        markFirestoreUnavailable(err);
        return await localFallback();
      }
      throw err;
    }
  }
  return await localFallback();
}

export const db = firestoreInstance;
export const firebaseAuth = authInstance;
export let isFirestoreActive = Boolean(firestoreInstance);
