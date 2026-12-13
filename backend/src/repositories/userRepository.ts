import { withFirestoreFallback } from '../config/firebaseAdmin';
import { UserRecord } from '../types/models';
import { ensureDemoSeedForUser, localMemoryStore } from './localStore';

const COLLECTION = 'users';

export const userRepository = {
  async getByUid(uid: string): Promise<UserRecord | null> {
    return withFirestoreFallback(
      async (firestore) => {
        const snap = await firestore.collection(COLLECTION).doc(uid).get();
        return snap.exists ? (snap.data() as UserRecord) : null;
      },
      () => {
        ensureDemoSeedForUser(uid);
        return localMemoryStore.users.get(uid) || null;
      },
    );
  },

  async upsert(user: UserRecord): Promise<UserRecord> {
    return withFirestoreFallback(
      async (firestore) => {
        await firestore.collection(COLLECTION).doc(user.uid).set(user, { merge: true });
        const snap = await firestore.collection(COLLECTION).doc(user.uid).get();
        return snap.data() as UserRecord;
      },
      () => {
        const existing = localMemoryStore.users.get(user.uid);
        const merged: UserRecord = {
          ...(existing || user),
          ...user,
          updatedAt: new Date().toISOString(),
        };
        localMemoryStore.users.set(user.uid, merged);
        return merged;
      },
    );
  },
};
