import fs from 'fs';
import path from 'path';
import { CodeChunk, GitHubIssueSummary, GitHubRepositorySummary } from '../../types/models';
import { logger } from '../../utils/logger';
import { githubApiService } from '../github/githubApiService';
import { mapGitHubIssue } from '../github/issueService';
import { mapGitHubRepository } from '../github/repositoryService';
import { chunkSourceCode } from '../rag/codeChunker';
import { makeRepositoryId } from '../rag/repositoryIndexer';
import { vectorStoreProvider } from '../rag/vectorStoreProvider';

export interface ExternalRepoRecord {
  repository: GitHubRepositorySummary;
  readmeExcerpt: string;
  treePaths: string[];
  issues: GitHubIssueSummary[];
}

export interface ExternalDatasetBundle {
  data_source: 'external-github';
  fetchedAt: string;
  repositories: ExternalRepoRecord[];
  totalRepositories: number;
  totalIssues: number;
  sourceMethod: string;
}

const TARGET_EXTERNAL_REPOS: Array<{ owner: string; repo: string }> = [
  { owner: 'vitejs', repo: 'vite' },
  { owner: 'expressjs', repo: 'express' },
  { owner: 'tiangolo', repo: 'fastapi' },
  { owner: 'pallets', repo: 'flask' },
  { owner: 'pmndrs', repo: 'zustand' },
  { owner: 'vitest-dev', repo: 'vitest' },
  { owner: 'tailwindlabs', repo: 'tailwindcss' },
  { owner: 'gin-gonic', repo: 'gin' },
  { owner: 'BurntSushi', repo: 'ripgrep' },
  { owner: 'actions', repo: 'checkout' },
];

const DATASET_FILE = path.resolve(
  __dirname,
  '../../../data/evaluation/external-github-dataset.json',
);

export function indexExternalDatasetIntoRag(bundle: ExternalDatasetBundle): void {
  for (const entry of bundle.repositories) {
    const fullName = entry.repository.fullName;
    const [owner, repo] = fullName.split('/');
    if (!owner || !repo) continue;
    const repoId = makeRepositoryId(owner, repo);

    if (entry.treePaths.length > 0) {
      vectorStoreProvider.setKnownTreePaths(repoId, entry.treePaths);
    }

    if (vectorStoreProvider.getChunks(repoId).length > 0) continue;

    const chunks: CodeChunk[] = [];
    if (entry.readmeExcerpt) {
      chunks.push(
        ...chunkSourceCode({
          repository: fullName,
          branch: entry.repository.defaultBranch || 'main',
          filePath: 'README.md',
          content: entry.readmeExcerpt,
        }),
      );
    }
    for (const filePath of entry.treePaths.slice(0, 60)) {
      if (filePath.toLowerCase() === 'readme.md') continue;
      const branch = entry.repository.defaultBranch || 'main';
      chunks.push({
        id: `${repoId}:${filePath}:0`,
        repository: fullName,
        branch,
        filePath,
        language: entry.repository.language || 'text',
        startLine: 1,
        endLine: 1,
        chunkIndex: 0,
        symbolName: filePath.split('/').pop(),
        content: `Verified file in ${fullName} (${entry.repository.language || 'multi'}): ${filePath}`,
        sourceUrl: `https://github.com/${fullName}/blob/${branch}/${filePath}`,
      });
    }
    if (chunks.length > 0) {
      vectorStoreProvider.upsertChunks(repoId, chunks);
    }
  }
}

export function loadSavedExternalDataset(): ExternalDatasetBundle | null {
  try {
    if (!fs.existsSync(DATASET_FILE)) return null;
    const parsed = JSON.parse(fs.readFileSync(DATASET_FILE, 'utf-8')) as ExternalDatasetBundle;
    if (Array.isArray(parsed.repositories) && parsed.repositories.length > 0) {
      indexExternalDatasetIntoRag(parsed);
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export async function ingestExternalGitHubDataset(
  options: { forceRefresh?: boolean; maxRepos?: number } = {},
): Promise<ExternalDatasetBundle> {
  if (!options.forceRefresh) {
    const saved = loadSavedExternalDataset();
    if (saved) return saved;
  }

  const targets = TARGET_EXTERNAL_REPOS.slice(0, options.maxRepos ?? TARGET_EXTERNAL_REPOS.length);
  const records: ExternalRepoRecord[] = [];

  for (const target of targets) {
    try {
      const rawRepo = await githubApiService.getRepository(target.owner, target.repo);
      const repository = mapGitHubRepository(rawRepo);

      const [readme, treeRaw, rawIssues] = await Promise.all([
        githubApiService.getRepositoryReadme(target.owner, target.repo).catch(() => ''),
        githubApiService
          .getRepositoryTree(target.owner, target.repo, repository.defaultBranch || 'main')
          .catch(() => ({ tree: [] })),
        githubApiService
          .getRepositoryIssues(target.owner, target.repo, { state: 'open', perPage: 12 })
          .catch(() => []),
      ]);

      const treePaths = Array.from(
        new Set(
          (treeRaw.tree || [])
            .filter((node) => node.type === 'blob' && Boolean(node.path))
            .map((node) => node.path)
            .slice(0, 400),
        ),
      );

      const issues = rawIssues
        .filter((item) => !item.pull_request && item.state === 'open')
        .slice(0, 8)
        .map((item) => {
          const mapped = mapGitHubIssue(item, repository.fullName, false);
          mapped.repositoryLanguage = repository.language;
          mapped.repositoryTopics = repository.topics;
          return mapped;
        });

      records.push({
        repository,
        readmeExcerpt: (readme || '').slice(0, 3500),
        treePaths,
        issues,
      });
    } catch (err) {
      logger.warn('Failed fetching external GitHub repo for dataset', {
        repo: `${target.owner}/${target.repo}`,
        err: err instanceof Error ? err.message : String(err),
      });
    }
  }

  if (records.length === 0) {
    const fallback = loadSavedExternalDataset();
    if (fallback) return fallback;
    throw new Error('Could not fetch any external GitHub repositories (API rate limit or offline).');
  }

  const bundle: ExternalDatasetBundle = {
    data_source: 'external-github',
    fetchedAt: new Date().toISOString(),
    repositories: records,
    totalRepositories: records.length,
    totalIssues: records.reduce((acc, r) => acc + r.issues.length, 0),
    sourceMethod: 'GitHub Public REST API v3 (repositories, git trees, READMEs, open issues)',
  };

  fs.mkdirSync(path.dirname(DATASET_FILE), { recursive: true });
  fs.writeFileSync(DATASET_FILE, JSON.stringify(bundle, null, 2), 'utf-8');
  indexExternalDatasetIntoRag(bundle);
  return bundle;
}
