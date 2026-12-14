import crypto from 'crypto';
import { db, isFirestoreAvailable } from '../config/firebaseAdmin';
import {
  ContributionRecord,
  LearningPathItem,
  NotificationItem,
  SavedIssueRecord,
  SavedItemStatus,
  SavedRepositoryRecord,
  SavedResourceRecord,
  StructuredLearningRoadmap,
} from '../types/models';
import { localMemoryStore } from './localStore';

const CONTRIBUTION_COL = 'contributions';
const SAVED_REPO_COL = 'savedRepositories';
const SAVED_ISSUE_COL = 'savedIssues';
const SAVED_RESOURCE_COL = 'savedResources';
const LEARNING_COL = 'learningPaths';
const ROADMAP_COL = 'learningRoadmaps';
const NOTIF_COL = 'notifications';

function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID()}`;
}

export const contributionRepository = {
  async listContributions(uid: string): Promise<ContributionRecord[]> {
    if (isFirestoreAvailable() && db) {
      const snap = await db
        .collection(CONTRIBUTION_COL)
        .where('uid', '==', uid)
        .get();
      return snap.docs
        .map((d) => d.data() as ContributionRecord)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    return Array.from(localMemoryStore.contributions.values())
      .filter((c) => c.uid === uid)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async getContributionById(uid: string, documentId: string): Promise<ContributionRecord | null> {
    if (isFirestoreAvailable() && db) {
      const snap = await db.collection(CONTRIBUTION_COL).doc(documentId).get();
      if (!snap.exists) return null;
      const data = snap.data() as ContributionRecord;
      return data.uid === uid ? data : null;
    }
    const current = localMemoryStore.contributions.get(documentId);
    return current && current.uid === uid ? current : null;
  },

  async createContribution(
    uid: string,
    payload: Omit<
      ContributionRecord,
      'documentId' | 'uid' | 'createdAt' | 'updatedAt' | 'verificationSource'
    > & { verificationSource?: 'manual' | 'github-verified' }
  ): Promise<ContributionRecord> {
    const now = new Date().toISOString();
    const record: ContributionRecord = {
      documentId: newId('contrib'),
      uid,
      ...payload,
      verificationSource: payload.verificationSource || 'manual',
      createdAt: now,
      updatedAt: now,
    };
    if (isFirestoreAvailable() && db) {
      await db.collection(CONTRIBUTION_COL).doc(record.documentId).set(record);
      return record;
    }
    localMemoryStore.contributions.set(record.documentId, record);
    return record;
  },

  async updateContribution(
    uid: string,
    documentId: string,
    patch: Partial<
      Pick<
        ContributionRecord,
        | 'status'
        | 'notes'
        | 'pullRequestUrl'
        | 'verificationSource'
        | 'githubVerifiedAt'
        | 'githubPrState'
        | 'githubVerificationNote'
        | 'testResultStatus'
        | 'testPassRate'
        | 'developerFeedback'
      >
    >
  ): Promise<ContributionRecord | null> {
    const sanitizedPatch = { ...patch };
    if (patch.pullRequestUrl !== undefined && patch.verificationSource === undefined) {
      sanitizedPatch.verificationSource = 'manual';
      sanitizedPatch.githubPrState = patch.pullRequestUrl ? 'unverified' : undefined;
    }
    if (isFirestoreAvailable() && db) {
      const ref = db.collection(CONTRIBUTION_COL).doc(documentId);
      const snap = await ref.get();
      if (!snap.exists) return null;
      const current = snap.data() as ContributionRecord;
      if (current.uid !== uid) return null;
      const updated: ContributionRecord = {
        ...current,
        ...sanitizedPatch,
        updatedAt: new Date().toISOString(),
      };
      await ref.set(updated, { merge: true });
      return updated;
    }

    const current = localMemoryStore.contributions.get(documentId);
    if (!current || current.uid !== uid) return null;
    const updated: ContributionRecord = {
      ...current,
      ...sanitizedPatch,
      updatedAt: new Date().toISOString(),
    };
    localMemoryStore.contributions.set(documentId, updated);
    return updated;
  },

  async deleteContribution(uid: string, documentId: string): Promise<boolean> {
    if (isFirestoreAvailable() && db) {
      const ref = db.collection(CONTRIBUTION_COL).doc(documentId);
      const snap = await ref.get();
      if (!snap.exists) return false;
      const current = snap.data() as ContributionRecord;
      if (current.uid !== uid) return false;
      await ref.delete();
      return true;
    }
    const current = localMemoryStore.contributions.get(documentId);
    if (!current || current.uid !== uid) return false;
    return localMemoryStore.contributions.delete(documentId);
  },

  async listSavedRepositories(uid: string): Promise<SavedRepositoryRecord[]> {
    if (isFirestoreAvailable() && db) {
      const snap = await db.collection(SAVED_REPO_COL).where('uid', '==', uid).get();
      return snap.docs
        .map((d) => d.data() as SavedRepositoryRecord)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return Array.from(localMemoryStore.savedRepositories.values())
      .filter((r) => r.uid === uid)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async saveRepository(
    uid: string,
    payload: Omit<SavedRepositoryRecord, 'documentId' | 'uid' | 'createdAt'>
  ): Promise<SavedRepositoryRecord> {
    const existing = (await this.listSavedRepositories(uid)).find(
      (r) => r.fullName.toLowerCase() === payload.fullName.toLowerCase()
    );
    if (existing) return existing;

    const record: SavedRepositoryRecord = {
      documentId: newId('repo'),
      uid,
      ...payload,
      createdAt: new Date().toISOString(),
    };
    if (isFirestoreAvailable() && db) {
      await db.collection(SAVED_REPO_COL).doc(record.documentId).set(record);
      return record;
    }
    localMemoryStore.savedRepositories.set(record.documentId, record);
    return record;
  },

  async removeSavedRepository(uid: string, documentId: string): Promise<boolean> {
    if (isFirestoreAvailable() && db) {
      const ref = db.collection(SAVED_REPO_COL).doc(documentId);
      const snap = await ref.get();
      if (!snap.exists) return false;
      if ((snap.data() as SavedRepositoryRecord).uid !== uid) return false;
      await ref.delete();
      return true;
    }
    const current = localMemoryStore.savedRepositories.get(documentId);
    if (!current || current.uid !== uid) return false;
    return localMemoryStore.savedRepositories.delete(documentId);
  },

  async listSavedIssues(uid: string): Promise<SavedIssueRecord[]> {
    if (isFirestoreAvailable() && db) {
      const snap = await db.collection(SAVED_ISSUE_COL).where('uid', '==', uid).get();
      return snap.docs
        .map((d) => d.data() as SavedIssueRecord)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return Array.from(localMemoryStore.savedIssues.values())
      .filter((i) => i.uid === uid)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async saveIssue(
    uid: string,
    payload: Omit<SavedIssueRecord, 'documentId' | 'uid' | 'createdAt'>
  ): Promise<SavedIssueRecord> {
    const existing = (await this.listSavedIssues(uid)).find(
      (i) => i.issueUrl === payload.issueUrl
    );
    if (existing) return existing;

    const record: SavedIssueRecord = {
      documentId: newId('issue'),
      uid,
      ...payload,
      createdAt: new Date().toISOString(),
    };
    if (isFirestoreAvailable() && db) {
      await db.collection(SAVED_ISSUE_COL).doc(record.documentId).set(record);
      return record;
    }
    localMemoryStore.savedIssues.set(record.documentId, record);
    return record;
  },

  async removeSavedIssue(uid: string, documentId: string): Promise<boolean> {
    if (isFirestoreAvailable() && db) {
      const ref = db.collection(SAVED_ISSUE_COL).doc(documentId);
      const snap = await ref.get();
      if (!snap.exists) return false;
      if ((snap.data() as SavedIssueRecord).uid !== uid) return false;
      await ref.delete();
      return true;
    }
    const current = localMemoryStore.savedIssues.get(documentId);
    if (!current || current.uid !== uid) return false;
    return localMemoryStore.savedIssues.delete(documentId);
  },

  async listLearningPaths(uid: string): Promise<LearningPathItem[]> {
    if (isFirestoreAvailable() && db) {
      const snap = await db.collection(LEARNING_COL).where('uid', '==', uid).get();
      return snap.docs.map((d) => d.data() as LearningPathItem);
    }
    return Array.from(localMemoryStore.learningPaths.values()).filter((l) => l.uid === uid);
  },

  async replaceLearningPaths(uid: string, items: Omit<LearningPathItem, 'documentId' | 'uid'>[]): Promise<LearningPathItem[]> {
    const existing = await this.listLearningPaths(uid);
    if (isFirestoreAvailable() && db) {
      const firestore = db;
      const batch = firestore.batch();
      for (const old of existing) {
        batch.delete(firestore.collection(LEARNING_COL).doc(old.documentId));
      }
      const created: LearningPathItem[] = items.map((item) => {
        const doc: LearningPathItem = {
          documentId: newId('learn'),
          uid,
          ...item,
        };
        batch.set(firestore.collection(LEARNING_COL).doc(doc.documentId), doc);
        return doc;
      });
      await batch.commit();
      return created;
    }

    for (const old of existing) {
      localMemoryStore.learningPaths.delete(old.documentId);
    }
    return items.map((item) => {
      const doc: LearningPathItem = {
        documentId: newId('learn'),
        uid,
        ...item,
      };
      localMemoryStore.learningPaths.set(doc.documentId, doc);
      return doc;
    });
  },

  async updateLearningProgress(uid: string, documentId: string, progress: number): Promise<LearningPathItem | null> {
    const clamped = Math.max(0, Math.min(100, progress));
    if (isFirestoreAvailable() && db) {
      const ref = db.collection(LEARNING_COL).doc(documentId);
      const snap = await ref.get();
      if (!snap.exists) return null;
      const data = snap.data() as LearningPathItem;
      if (data.uid !== uid) return null;
      const updated = { ...data, progress: clamped };
      await ref.set(updated, { merge: true });
      return updated;
    }
    const current = localMemoryStore.learningPaths.get(documentId);
    if (!current || current.uid !== uid) return null;
    const updated = { ...current, progress: clamped };
    localMemoryStore.learningPaths.set(documentId, updated);
    return updated;
  },

  async listNotifications(uid: string): Promise<NotificationItem[]> {
    if (isFirestoreAvailable() && db) {
      const snap = await db.collection(NOTIF_COL).where('uid', '==', uid).get();
      return snap.docs
        .map((d) => d.data() as NotificationItem)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return Array.from(localMemoryStore.notifications.values())
      .filter((n) => n.uid === uid)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async updateSavedRepository(
    uid: string,
    documentId: string,
    patch: { notes?: string; itemStatus?: SavedItemStatus }
  ): Promise<SavedRepositoryRecord | null> {
    if (isFirestoreAvailable() && db) {
      const ref = db.collection(SAVED_REPO_COL).doc(documentId);
      const snap = await ref.get();
      if (!snap.exists) return null;
      const current = snap.data() as SavedRepositoryRecord;
      if (current.uid !== uid) return null;
      const updated = { ...current, ...patch };
      await ref.set(updated, { merge: true });
      return updated;
    }
    const current = localMemoryStore.savedRepositories.get(documentId);
    if (!current || current.uid !== uid) return null;
    const updated = { ...current, ...patch };
    localMemoryStore.savedRepositories.set(documentId, updated);
    return updated;
  },

  async updateSavedIssue(
    uid: string,
    documentId: string,
    patch: { notes?: string; itemStatus?: SavedItemStatus }
  ): Promise<SavedIssueRecord | null> {
    if (isFirestoreAvailable() && db) {
      const ref = db.collection(SAVED_ISSUE_COL).doc(documentId);
      const snap = await ref.get();
      if (!snap.exists) return null;
      const current = snap.data() as SavedIssueRecord;
      if (current.uid !== uid) return null;
      const updated = { ...current, ...patch };
      await ref.set(updated, { merge: true });
      return updated;
    }
    const current = localMemoryStore.savedIssues.get(documentId);
    if (!current || current.uid !== uid) return null;
    const updated = { ...current, ...patch };
    localMemoryStore.savedIssues.set(documentId, updated);
    return updated;
  },

  async listSavedResources(uid: string): Promise<SavedResourceRecord[]> {
    if (isFirestoreAvailable() && db) {
      const snap = await db.collection(SAVED_RESOURCE_COL).where('uid', '==', uid).get();
      return snap.docs
        .map((d) => d.data() as SavedResourceRecord)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return Array.from(localMemoryStore.savedResources.values())
      .filter((r) => r.uid === uid)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async saveResource(
    uid: string,
    payload: Omit<SavedResourceRecord, 'documentId' | 'uid' | 'createdAt'>
  ): Promise<SavedResourceRecord> {
    const record: SavedResourceRecord = {
      documentId: newId('res'),
      uid,
      ...payload,
      itemStatus: payload.itemStatus || 'Bookmarked',
      createdAt: new Date().toISOString(),
    };
    if (isFirestoreAvailable() && db) {
      await db.collection(SAVED_RESOURCE_COL).doc(record.documentId).set(record);
      return record;
    }
    localMemoryStore.savedResources.set(record.documentId, record);
    return record;
  },

  async updateSavedResource(
    uid: string,
    documentId: string,
    patch: { notes?: string; itemStatus?: SavedItemStatus }
  ): Promise<SavedResourceRecord | null> {
    if (isFirestoreAvailable() && db) {
      const ref = db.collection(SAVED_RESOURCE_COL).doc(documentId);
      const snap = await ref.get();
      if (!snap.exists) return null;
      const current = snap.data() as SavedResourceRecord;
      if (current.uid !== uid) return null;
      const updated = { ...current, ...patch };
      await ref.set(updated, { merge: true });
      return updated;
    }
    const current = localMemoryStore.savedResources.get(documentId);
    if (!current || current.uid !== uid) return null;
    const updated = { ...current, ...patch };
    localMemoryStore.savedResources.set(documentId, updated);
    return updated;
  },

  async removeSavedResource(uid: string, documentId: string): Promise<boolean> {
    if (isFirestoreAvailable() && db) {
      const ref = db.collection(SAVED_RESOURCE_COL).doc(documentId);
      const snap = await ref.get();
      if (!snap.exists) return false;
      if ((snap.data() as SavedResourceRecord).uid !== uid) return false;
      await ref.delete();
      return true;
    }
    const current = localMemoryStore.savedResources.get(documentId);
    if (!current || current.uid !== uid) return false;
    return localMemoryStore.savedResources.delete(documentId);
  },

  async getSavedRoadmap(uid: string): Promise<StructuredLearningRoadmap | null> {
    if (isFirestoreAvailable() && db) {
      const snap = await db.collection(ROADMAP_COL).doc(uid).get();
      return snap.exists ? (snap.data() as StructuredLearningRoadmap) : null;
    }
    return localMemoryStore.learningRoadmaps.get(uid) || null;
  },

  async saveRoadmap(roadmap: StructuredLearningRoadmap): Promise<StructuredLearningRoadmap> {
    const doc: StructuredLearningRoadmap = {
      ...roadmap,
      documentId: roadmap.uid,
    };
    if (isFirestoreAvailable() && db) {
      await db.collection(ROADMAP_COL).doc(roadmap.uid).set(doc);
      return doc;
    }
    localMemoryStore.learningRoadmaps.set(roadmap.uid, doc);
    return doc;
  },
};
