import { db, isFirestoreAvailable, markFirestoreUnavailable } from '../../config/firebaseAdmin';
import { CodeChunk, RepositoryIndexStatus } from '../../types/models';
import { logger } from '../../utils/logger';

export interface VectorStoreProvider {
  upsertChunks(repositoryId: string, chunks: CodeChunk[]): void;
  getChunks(repositoryId: string): CodeChunk[];
  setKnownTreePaths(repositoryId: string, paths: string[]): void;
  getKnownTreePaths(repositoryId: string): string[];
  searchByVector(repositoryId: string, queryVector: number[], topK: number): CodeChunk[];
  setStatus(status: RepositoryIndexStatus): void;
  getStatus(repositoryId: string): RepositoryIndexStatus | null;
  listStatuses(): RepositoryIndexStatus[];
  deleteRepositoryIndex(repositoryId: string): boolean;
  getStats?(): { indexedRepos: number; trackedTrees: number; maxRepos: number };
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

const MAX_INDEXED_REPOS = 1500;

class InMemoryVectorStore implements VectorStoreProvider {
  private readonly chunkStore = new Map<string, CodeChunk[]>();
  private readonly statusStore = new Map<string, RepositoryIndexStatus>();
  private readonly treePathStore = new Map<string, string[]>();

  private enforceRepoCap(incomingRepoId: string): void {
    if (this.chunkStore.has(incomingRepoId)) return;
    while (this.chunkStore.size >= MAX_INDEXED_REPOS) {
      const oldestKey = this.chunkStore.keys().next().value;
      if (!oldestKey) break;
      this.chunkStore.delete(oldestKey);
      this.statusStore.delete(oldestKey);
      this.treePathStore.delete(oldestKey);
    }
  }

  upsertChunks(repositoryId: string, chunks: CodeChunk[]): void {
    this.enforceRepoCap(repositoryId);
    if (this.chunkStore.has(repositoryId)) {
      this.chunkStore.delete(repositoryId);
    }
    this.chunkStore.set(repositoryId, chunks);
  }

  getChunks(repositoryId: string): CodeChunk[] {
    const chunks = this.chunkStore.get(repositoryId);
    if (!chunks) return [];
    this.chunkStore.delete(repositoryId);
    this.chunkStore.set(repositoryId, chunks);
    return chunks;
  }

  setKnownTreePaths(repositoryId: string, paths: string[]): void {
    if (this.treePathStore.size >= MAX_INDEXED_REPOS && !this.treePathStore.has(repositoryId)) {
      const oldestKey = this.treePathStore.keys().next().value;
      if (oldestKey) this.treePathStore.delete(oldestKey);
    }
    this.treePathStore.set(repositoryId, Array.from(new Set(paths)));
  }

  getKnownTreePaths(repositoryId: string): string[] {
    return this.treePathStore.get(repositoryId) || [];
  }

  getStats() {
    return {
      indexedRepos: this.chunkStore.size,
      trackedTrees: this.treePathStore.size,
      maxRepos: MAX_INDEXED_REPOS,
    };
  }

  searchByVector(repositoryId: string, queryVector: number[], topK: number): CodeChunk[] {
    const chunks = this.getChunks(repositoryId).filter(
      (c) => Array.isArray(c.embedding) && c.embedding.length > 0
    );
    return chunks
      .map((chunk) => ({
        ...chunk,
        score: Math.round(cosineSimilarity(queryVector, chunk.embedding!) * 1000) / 1000,
      }))
      .sort((a, b) => (b.score || 0) - (a.score || 0))
      .slice(0, topK);
  }

  setStatus(status: RepositoryIndexStatus): void {
    this.statusStore.set(status.repositoryId, status);
    // Persist index metadata only to Firestore; vector embeddings remain in dedicated store
    if (isFirestoreAvailable() && db) {
      db.collection('repository_indexes')
        .doc(status.repositoryId)
        .set(status, { merge: true })
        .catch((err) => {
          markFirestoreUnavailable(err);
          logger.warn('Failed to persist repository index metadata', { err });
        });
    }
  }

  getStatus(repositoryId: string): RepositoryIndexStatus | null {
    return this.statusStore.get(repositoryId) || null;
  }

  listStatuses(): RepositoryIndexStatus[] {
    return Array.from(this.statusStore.values());
  }

  deleteRepositoryIndex(repositoryId: string): boolean {
    const hadChunks = this.chunkStore.delete(repositoryId);
    const hadStatus = this.statusStore.delete(repositoryId);
    this.treePathStore.delete(repositoryId);
    return hadChunks || hadStatus;
  }
}

export const vectorStoreProvider: VectorStoreProvider = new InMemoryVectorStore();
