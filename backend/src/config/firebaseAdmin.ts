import crypto from 'crypto';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { Auth, getAuth } from 'firebase-admin/auth';
import { Firestore, getFirestore } from 'firebase-admin/firestore';
import { env, isFirebaseConfigured } from './env';
import { logger } from '../utils/logger';

let firestoreInstance: Firestore | null = null;
let authInstance: Auth | null = null;
let firestoreOperational = false;
let firestoreVerified = false;
let firestoreVerificationError: string | null = null;
let lastFirestoreVerificationAt: string | null = null;
let lastVerificationCheckMs = 0;
let fallbackWarned = false;

const VERIFICATION_CACHE_TTL_MS = 30_000;

export interface FirestoreVerificationResult {
  configured: boolean;
  adminInitialized: boolean;
  verified: boolean;
  operational: boolean;
  persistenceMode: 'firestore' | 'in-memory-fallback';
  lastVerifiedAt: string | null;
  latencyMs?: number;
  error?: string;
}

export function markFirestoreUnavailable(err?: unknown): void {
  const errMsg = err instanceof Error ? err.message : String(err || 'Firestore operation failed');
  firestoreOperational = false;
  firestoreVerified = false;
  firestoreVerificationError = errMsg;
  if (!fallbackWarned) {
    fallbackWarned = true;
    logger.error(
      'Firestore database operation failed; falling back to local in-memory persistence.',
      { error: errMsg },
    );
  }
}

if (isFirebaseConfigured && env.NODE_ENV !== 'test') {
  try {
    if (getApps().length === 0) {
      initializeApp({
        credential: cert({
          projectId: env.FIREBASE_PROJECT_ID,
          clientEmail: env.FIREBASE_CLIENT_EMAIL,
          privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        }),
      });
    }
    firestoreInstance = getFirestore();
    authInstance = getAuth();
    firestoreOperational = true;
    logger.info('Firebase Admin SDK initialized (awaiting Firestore read/write verification).');
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    logger.error('Failed to initialize Firebase Admin SDK.', { error: errMsg });
    firestoreInstance = null;
    authInstance = null;
    firestoreOperational = false;
    firestoreVerified = false;
    firestoreVerificationError = errMsg;
  }
} else {
  logger.warn(
    'Firebase Admin credentials not configured. Using local in-memory store for development/demo mode.',
  );
}

/**
 * Verifies live Firestore database connectivity with an actual write -> read -> delete
 * cycle on a temporary document under `_diagnostics` so health status never relies solely
 * on Firebase Admin SDK initialization.
 */
export async function verifyFirestoreConnection(options?: {
  force?: boolean;
  firestoreOverride?: Firestore;
}): Promise<FirestoreVerificationResult> {
  const targetFirestore = options?.firestoreOverride ?? firestoreInstance;
  const configuredOrOverride = isFirebaseConfigured || Boolean(options?.firestoreOverride);
  if (!configuredOrOverride || !targetFirestore) {
    const reason = isFirebaseConfigured
      ? firestoreVerificationError || 'Firebase Admin SDK is not initialized.'
      : 'Firebase Admin credentials are not configured.';
    firestoreOperational = false;
    firestoreVerified = false;
    return {
      configured: isFirebaseConfigured,
      adminInitialized: getApps().length > 0,
      verified: false,
      operational: false,
      persistenceMode: 'in-memory-fallback',
      lastVerifiedAt: lastFirestoreVerificationAt,
      error: reason,
    };
  }

  const nowMs = Date.now();
  if (
    !options?.force &&
    !options?.firestoreOverride &&
    lastVerificationCheckMs > 0 &&
    nowMs - lastVerificationCheckMs < VERIFICATION_CACHE_TTL_MS
  ) {
    return getFirestoreDiagnostics();
  }

  const startedAt = Date.now();
  const nowIso = new Date().toISOString();
  const docId = `health_${process.pid}_${startedAt}_${crypto.randomBytes(4).toString('hex')}`;
  const token = crypto.randomBytes(8).toString('hex');
  const docRef = targetFirestore.collection('_diagnostics').doc(docId);

  try {
    await docRef.set({
      ok: true,
      token,
      env: env.NODE_ENV,
      checkedAt: nowIso,
    });

    const snap = await docRef.get();
    const data = snap.data();
    if (!snap.exists || data?.ok !== true || data?.token !== token) {
      throw new Error('Firestore diagnostic read-back did not match written temporary document.');
    }

    const latencyMs = Date.now() - startedAt;
    if (!options?.firestoreOverride) {
      firestoreOperational = true;
      firestoreVerified = true;
      firestoreVerificationError = null;
      fallbackWarned = false;
      lastFirestoreVerificationAt = nowIso;
      lastVerificationCheckMs = Date.now();
    }

    return {
      configured: configuredOrOverride,
      adminInitialized: getApps().length > 0 || Boolean(options?.firestoreOverride),
      verified: true,
      operational: true,
      persistenceMode: 'firestore',
      lastVerifiedAt: nowIso,
      latencyMs,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err || 'Unknown Firestore error');
    if (!options?.firestoreOverride) {
      lastFirestoreVerificationAt = nowIso;
      lastVerificationCheckMs = Date.now();
      markFirestoreUnavailable(errMsg);
    }

    return {
      configured: configuredOrOverride,
      adminInitialized: getApps().length > 0 || Boolean(options?.firestoreOverride),
      verified: false,
      operational: false,
      persistenceMode: 'in-memory-fallback',
      lastVerifiedAt: nowIso,
      error: errMsg,
    };
  } finally {
    await docRef.delete().catch((delErr: unknown) => {
      logger.warn('Failed to delete temporary Firestore health-check document', {
        docId,
        error: delErr instanceof Error ? delErr.message : String(delErr),
      });
    });
  }
}

export function getFirestoreDiagnostics(): FirestoreVerificationResult {
  const operational = Boolean(firestoreInstance && firestoreOperational);
  return {
    configured: isFirebaseConfigured,
    adminInitialized: getApps().length > 0,
    verified: firestoreVerified,
    operational,
    persistenceMode: operational && firestoreVerified ? 'firestore' : 'in-memory-fallback',
    lastVerifiedAt: lastFirestoreVerificationAt,
    ...(firestoreVerificationError ? { error: firestoreVerificationError } : {}),
  };
}

export function isFirestoreAvailable(): boolean {
  return Boolean(firestoreInstance && firestoreOperational);
}

export async function withFirestoreFallback<T>(
  firestoreOp: (firestore: Firestore) => Promise<T>,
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
