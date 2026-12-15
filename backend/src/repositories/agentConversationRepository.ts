
import { withFirestoreFallback } from '../config/firebaseAdmin';
import { env } from '../config/env';
import { AgentConversationRecord } from '../types/models';
import { localMemoryStore } from './localStore';

const COLLECTION = 'agent_conversations';

export const agentConversationRepository = {
  async listByUser(uid: string): Promise<AgentConversationRecord[]> {
    return withFirestoreFallback(
      async (firestore) => {
        const snap = await firestore
          .collection(COLLECTION)
          .where('uid', '==', uid)
          .limit(40)
          .get();

        return snap.docs
          .map((d) => d.data() as AgentConversationRecord)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      () =>
        Array.from(localMemoryStore.agentConversations.values())
          .filter((c) => c.uid === uid)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  },

  async recordTurn(params: {
    uid: string;
    repositoryFullName?: string;
    issueNumber?: number;
    action: string;
    promptSummary: string;
    responseSummary: string;
    modelUsed?: string;
  }): Promise<AgentConversationRecord> {
    const now = new Date().toISOString();
    const documentId = `${params.uid}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const record: AgentConversationRecord = {
      documentId,
      uid: params.uid,
      repositoryFullName: params.repositoryFullName || 'general',
      ...(params.issueNumber !== undefined && {
        issueNumber: params.issueNumber,
      }),
      action: params.action,
      promptSummary: params.promptSummary.slice(0, 400),
      responseSummary: params.responseSummary.slice(0, 1200),
      modelUsed: params.modelUsed || env.GROQ_MODEL || 'openai/gpt-oss-20b',
      createdAt: now,
    };

    return withFirestoreFallback(
      async (firestore) => {
        await firestore.collection(COLLECTION).doc(documentId).set(record);
        return record;
      },
      () => {
        localMemoryStore.agentConversations.set(documentId, record);
        return record;
      },
    );
  },
};
