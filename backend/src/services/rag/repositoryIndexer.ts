import { CodeChunk, RepositoryExclusionBreakdown, RepositoryIndexStatus } from '../../types/models';
import { githubApiService } from '../github/githubApiService';
import { chunkSourceCode, isAllowedSourceFile, scoreFileForIndexing } from './codeChunker';
import { embeddingProvider } from './embeddingProvider';
import { vectorStoreProvider } from './vectorStoreProvider';
import { logger } from '../../utils/logger';

export function makeRepositoryId(owner: string, repo: string): string {
  return `${owner.toLowerCase()}__${repo.toLowerCase()}`;
}

export const repositoryIndexer = {
  getStatus(repositoryId: string): RepositoryIndexStatus {
    return (
      vectorStoreProvider.getStatus(repositoryId) || {
        repositoryId,
        repositoryFullName: repositoryId.replace('__', '/'),
        branch: 'main',
        status: 'idle',
        retrievalMode: embeddingProvider.isAvailable ? 'semantic' : 'lexical',
        totalFilesScanned: 0,
        indexedFiles: 0,
        totalChunks: 0,
        skippedFiles: 0,
        files: [],
      }
    );
  },

  listIndexes(): RepositoryIndexStatus[] {
    return vectorStoreProvider.listStatuses();
  },

  clearIndex(repositoryId: string): boolean {
    return vectorStoreProvider.deleteRepositoryIndex(repositoryId);
  },

  async indexRepository(params: {
    owner: string;
    repo: string;
    branch?: string;
    selectedPaths?: string[];
    focusKeywords?: string[];
    maxFiles?: number;
    maxContextTokens?: number;
  }): Promise<RepositoryIndexStatus> {
    const fullName = `${params.owner}/${params.repo}`;
    const repositoryId = makeRepositoryId(params.owner, params.repo);
    const maxFiles = Math.min(params.maxFiles || 24, 60);
    const maxContextTokens = Math.min(params.maxContextTokens || 40000, 100000);

    let branch = params.branch;
    if (!branch) {
      const repoMeta = await githubApiService.getRepository(params.owner, params.repo);
      branch = repoMeta.default_branch || 'main';
    }

    const initialStatus: RepositoryIndexStatus = {
      repositoryId,
      repositoryFullName: fullName,
      branch: branch!,
      status: 'indexing',
      retrievalMode: embeddingProvider.isAvailable ? 'semantic' : 'lexical',
      totalFilesScanned: 0,
      indexedFiles: 0,
      totalChunks: 0,
      skippedFiles: 0,
      files: [],
    };
    vectorStoreProvider.setStatus(initialStatus);

    try {
      const treeRes = await githubApiService.getRepositoryTree(params.owner, params.repo, branch!);
      const blobs = treeRes.tree.filter((item) => item.type === 'blob');
      vectorStoreProvider.setKnownTreePaths(
        repositoryId,
        blobs.map((b) => b.path),
      );

      const exclusionBreakdown: RepositoryExclusionBreakdown = {
        binaryOrAsset: 0,
        dependencyFolder: 0,
        generatedOrLockfile: 0,
        sensitiveFile: 0,
        oversized: 0,
      };

      let candidatePaths: typeof blobs = [];
      for (const blob of blobs) {
        const check = isAllowedSourceFile(blob.path, blob.size);
        if (check.allowed) {
          candidatePaths.push(blob);
        } else if (check.category) {
          exclusionBreakdown[check.category] += 1;
        }
      }

      const skippedFiles = blobs.length - candidatePaths.length;

      if (params.selectedPaths && params.selectedPaths.length > 0) {
        const selectedSet = new Set(params.selectedPaths);
        candidatePaths = candidatePaths.filter((b) => selectedSet.has(b.path));
      } else {
        candidatePaths.sort(
          (a, b) =>
            scoreFileForIndexing(b.path, params.focusKeywords) -
            scoreFileForIndexing(a.path, params.focusKeywords)
        );
      }

      const filesToFetch = candidatePaths.slice(0, maxFiles);
      const allChunks: CodeChunk[] = [];
      const indexedFilePaths: string[] = [];
      const languagesIndexed: Record<string, number> = {};
      const moduleBreakdown: Record<string, number> = {};
      let totalContextTokens = 0;

      for (const item of filesToFetch) {
        if (totalContextTokens >= maxContextTokens) break;
        try {
          const content = await githubApiService.getFileContent(
            params.owner,
            params.repo,
            item.path,
            branch!
          );
          if (!content.trim()) continue;
          const fileChunks = chunkSourceCode({
            repository: fullName,
            branch: branch!,
            filePath: item.path,
            content,
          });
          for (const chunk of fileChunks) {
            const tokens = chunk.tokenEstimate || 0;
            if (totalContextTokens + tokens > maxContextTokens && allChunks.length > 0) {
              break;
            }
            allChunks.push(chunk);
            totalContextTokens += tokens;
            languagesIndexed[chunk.language] = (languagesIndexed[chunk.language] || 0) + 1;
            const mod = chunk.directory || '.';
            moduleBreakdown[mod] = (moduleBreakdown[mod] || 0) + 1;
          }
          indexedFilePaths.push(item.path);
        } catch (err) {
          logger.debug('Skipped file during RAG indexing', {
            path: item.path,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }

      let retrievalMode: 'semantic' | 'lexical' = 'lexical';
      if (embeddingProvider.isAvailable && allChunks.length > 0) {
        const embeddings = await embeddingProvider.embedTexts(
          allChunks.slice(0, 60).map((c) => `${c.filePath}\n${c.content}`)
        );
        if (embeddings && embeddings.length > 0) {
          retrievalMode = 'semantic';
          for (let i = 0; i < embeddings.length; i += 1) {
            allChunks[i].embedding = embeddings[i];
          }
        }
      }

      vectorStoreProvider.upsertChunks(repositoryId, allChunks);

      const finalStatus: RepositoryIndexStatus = {
        repositoryId,
        repositoryFullName: fullName,
        branch: branch!,
        status: 'indexed',
        retrievalMode,
        totalFilesScanned: blobs.length,
        indexedFiles: indexedFilePaths.length,
        totalChunks: allChunks.length,
        totalContextTokens,
        skippedFiles,
        treeTruncated: treeRes.truncated,
        priorityStrategy: params.focusKeywords?.length
          ? `Selective priority indexing (focus: ${params.focusKeywords.slice(0, 4).join(', ')})`
          : 'Selective priority indexing (README, manifests, core source modules, token-budget capped)',
        exclusionBreakdown,
        languagesIndexed,
        moduleBreakdown,
        indexedAt: new Date().toISOString(),
        files: indexedFilePaths,
      };
      vectorStoreProvider.setStatus(finalStatus);
      return finalStatus;
    } catch (err) {
      const failedStatus: RepositoryIndexStatus = {
        ...initialStatus,
        status: 'failed',
        error: err instanceof Error ? err.message : 'Repository indexing failed',
      };
      vectorStoreProvider.setStatus(failedStatus);
      throw err;
    }
  },
};
