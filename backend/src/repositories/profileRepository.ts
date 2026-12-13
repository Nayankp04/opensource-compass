import { withFirestoreFallback } from '../config/firebaseAdmin';
import { DeveloperProfile } from '../types/models';
import { ensureDemoSeedForUser, localMemoryStore } from './localStore';

const COLLECTION = 'developer_profiles';

export const profileRepository = {
  async getByUid(uid: string): Promise<DeveloperProfile | null> {
    return withFirestoreFallback(
      async (firestore) => {
        const snap = await firestore.collection(COLLECTION).doc(uid).get();
        return snap.exists ? (snap.data() as DeveloperProfile) : null;
      },
      () => {
        ensureDemoSeedForUser(uid);
        return localMemoryStore.profiles.get(uid) || null;
      },
    );
  },

  async upsert(uid: string, patch: Partial<DeveloperProfile>): Promise<DeveloperProfile> {
    const existing = await this.getByUid(uid);
    const merged: DeveloperProfile = {
      primaryLanguages: [],
      secondaryLanguages: [],
      programmingLanguages: [],
      frameworks: [],
      technologies: [],
      databases: [],
      skills: [],
      confirmedSkills: [],
      probableSkills: [],
      selfReportedSkills: [],
      unknownSkills: [],
      skillGaps: [],
      interests: [],
      preferredCategories: [],
      preferredDifficulty: 'beginner',
      experienceLevel: 'beginner',
      inferredSkills: [],
      declaredSkills: [],
      projectExperience: [],
      evidence: [],
      ...existing,
      ...patch,
      uid,
    };

    return withFirestoreFallback(
      async (firestore) => {
        await firestore.collection(COLLECTION).doc(uid).set(merged, { merge: true });
        return merged;
      },
      () => {
        localMemoryStore.profiles.set(uid, merged);
        return merged;
      },
    );
  },
};
