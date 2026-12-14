import axios, { AxiosError } from 'axios';
import { env } from '../../config/env';
import { ApiError } from '../../utils/ApiError';
import { logger } from '../../utils/logger';
import {
  BoundedConcurrencyQueue,
  ScalableTtlCache,
  SingleFlightCoalescer,
} from '../../utils/scalableCache';

const CACHE_TTL_MS = 5 * 60 * 1000;
const githubResponseCache = new ScalableTtlCache<unknown>('github-api', 12000, CACHE_TTL_MS);
const githubCoalescer = new SingleFlightCoalescer();
const githubUpstreamQueue = new BoundedConcurrencyQueue(25, 2500);

export function getGitHubScaleStats() {
  return {
    cache: githubResponseCache.getStats(),
    coalescer: githubCoalescer.getStats(),
    upstreamQueue: githubUpstreamQueue.getStats(),
  };
}

function getCached<T>(key: string): T | null {
  return githubResponseCache.get(key) as T | null;
}

function setCached<T>(key: string, value: T, ttlMs = CACHE_TTL_MS) {
  githubResponseCache.set(key, value, ttlMs);
}

export function sanitizeRepoSegment(segment: string): string {
  const cleaned = segment.trim();
  if (!/^[a-zA-Z0-9._-]+$/.test(cleaned) || cleaned === '..' || cleaned === '.') {
    throw ApiError.badRequest(`Invalid repository identifier: ${segment}`);
  }
  return cleaned;
}

export function sanitizeRepoFilePath(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (
    !normalized ||
    normalized.includes('..') ||
    normalized.includes('\0') ||
    normalized.startsWith('/')
  ) {
    throw ApiError.badRequest('Invalid file path (path traversal detected)');
  }
  return normalized;
}

const GITHUB_API_BASE_URL = 'https://api.github.com';

function buildGitHubHeaders(userToken?: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'OpenSource-Compass/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  const token = userToken || env.GITHUB_TOKEN;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

function handleGitHubError(err: unknown, context: string): never {
  if (axios.isAxiosError(err)) {
    const axiosErr = err as AxiosError<{ message?: string }>;
    const status = axiosErr.response?.status;
    const ghMessage = axiosErr.response?.data?.message || axiosErr.message;
    const remaining = axiosErr.response?.headers?.['x-ratelimit-remaining'];

    logger.warn('GitHub API request failed', { context, status, ghMessage, remaining });

    if (status === 404) {
      throw ApiError.notFound(`GitHub resource not found (${context})`);
    }
    if (status === 403 || status === 429 || remaining === '0') {
      throw ApiError.tooManyRequests(
        'GitHub API rate limit reached. Configure GITHUB_TOKEN in backend/.env for higher limits.'
      );
    }
    if (status === 401) {
      throw ApiError.upstream('GitHub token authentication failed. Verify GITHUB_TOKEN.');
    }
    throw ApiError.upstream(`GitHub API error (${context}): ${ghMessage}`);
  }
  throw err instanceof Error ? err : ApiError.upstream(`GitHub API error (${context})`);
}

export async function githubGet<T>(
  path: string,
  params?: Record<string, unknown>,
  cacheKey?: string,
  userToken?: string | null
): Promise<T> {
  const tokenScope = userToken ? `user:${userToken.slice(-6)}` : 'app';
  const key = cacheKey || `${tokenScope}:${path}:${JSON.stringify(params || {})}`;
  if (env.NODE_ENV !== 'test') {
    const cached = getCached<T>(key);
    if (cached) return cached;
  }

  return githubCoalescer.run(key, async () => {
    try {
      const response = await githubUpstreamQueue.run(() =>
        axios.get<T>(`${GITHUB_API_BASE_URL}${path}`, {
          params,
          headers: buildGitHubHeaders(userToken),
          timeout: 10000,
        }),
      );
      if (env.NODE_ENV !== 'test') {
        setCached(key, response.data);
      }
      return response.data;
    } catch (err) {
      handleGitHubError(err, path);
    }
  });
}

export async function githubGraphql<T>(
  query: string,
  variables: Record<string, unknown>,
  userToken?: string | null
): Promise<T> {
  const token = userToken || env.GITHUB_TOKEN;
  if (!token) {
    throw ApiError.unauthorized('GitHub GraphQL API requires an authenticated GitHub token.');
  }
  try {
    const response = await axios.post<{ data?: T; errors?: Array<{ message: string }> }>(
      `${GITHUB_API_BASE_URL}/graphql`,
      { query, variables },
      { headers: buildGitHubHeaders(token), timeout: 10000 }
    );
    if (response.data?.errors?.length) {
      throw ApiError.upstream(`GitHub GraphQL error: ${response.data.errors[0].message}`);
    }
    return response.data.data as T;
  } catch (err) {
    handleGitHubError(err, '/graphql');
  }
}

export const githubApiService = {
  async getUser(username: string, userToken?: string | null) {
    const clean = sanitizeRepoSegment(username);
    return githubGet<Record<string, any>>(`/users/${clean}`, undefined, undefined, userToken);
  },

  async getAuthenticatedUser(userToken: string) {
    return githubGet<Record<string, any>>('/user', undefined, undefined, userToken);
  },

  async getUserRepositories(
    username: string,
    page = 1,
    perPage = 30,
    userToken?: string | null
  ) {
    const clean = sanitizeRepoSegment(username);
    return githubGet<Record<string, any>[]>(
      `/users/${clean}/repos`,
      {
        sort: 'updated',
        direction: 'desc',
        type: 'owner',
        page,
        per_page: Math.min(perPage, 100),
      },
      undefined,
      userToken
    );
  },

  async getAuthenticatedUserRepositories(
    page = 1,
    perPage = 30,
    userToken: string
  ) {
    return githubGet<Record<string, any>[]>(
      '/user/repos',
      {
        sort: 'updated',
        direction: 'desc',
        affiliation: 'owner,collaborator',
        page,
        per_page: Math.min(perPage, 100),
      },
      undefined,
      userToken
    );
  },

  async getRepositoryCommits(
    owner: string,
    repo: string,
    author?: string,
    perPage = 10,
    userToken?: string | null
  ) {
    const o = sanitizeRepoSegment(owner);
    const r = sanitizeRepoSegment(repo);
    return githubGet<Record<string, any>[]>(
      `/repos/${o}/${r}/commits`,
      {
        ...(author ? { author } : {}),
        per_page: Math.min(perPage, 30),
      },
      undefined,
      userToken
    );
  },

  async searchGitHubIssuesAndPrs(
    query: string,
    page = 1,
    perPage = 20,
    userToken?: string | null
  ) {
    return githubGet<{ total_count: number; items: Record<string, any>[] }>(
      '/search/issues',
      {
        q: query,
        sort: 'updated',
        order: 'desc',
        page,
        per_page: Math.min(perPage, 40),
      },
      undefined,
      userToken
    );
  },

  async getRepository(owner: string, repo: string) {
    const o = sanitizeRepoSegment(owner);
    const r = sanitizeRepoSegment(repo);
    return githubGet<Record<string, any>>(`/repos/${o}/${r}`);
  },

  async getRepositoryLanguages(owner: string, repo: string) {
    const o = sanitizeRepoSegment(owner);
    const r = sanitizeRepoSegment(repo);
    return githubGet<Record<string, number>>(`/repos/${o}/${r}/languages`);
  },

  async getRepositoryContributors(owner: string, repo: string, perPage = 10) {
    const o = sanitizeRepoSegment(owner);
    const r = sanitizeRepoSegment(repo);
    return githubGet<Record<string, any>[]>(`/repos/${o}/${r}/contributors`, {
      per_page: Math.min(perPage, 20),
    });
  },

  async getRepositoryReadme(owner: string, repo: string): Promise<string> {
    const o = sanitizeRepoSegment(owner);
    const r = sanitizeRepoSegment(repo);
    try {
      const data = await githubGet<{ content?: string; encoding?: string }>(
        `/repos/${o}/${r}/readme`
      );
      if (data.content && data.encoding === 'base64') {
        return Buffer.from(data.content, 'base64').toString('utf8');
      }
      return '';
    } catch {
      return '';
    }
  },

  async getRepositoryTree(owner: string, repo: string, branch = 'main') {
    const o = sanitizeRepoSegment(owner);
    const r = sanitizeRepoSegment(repo);
    const b = branch.replace(/[^a-zA-Z0-9._/-]/g, '');
    return githubGet<{
      sha: string;
      truncated: boolean;
      tree: Array<{ path: string; type: 'blob' | 'tree'; size?: number; sha: string }>;
    }>(`/repos/${o}/${r}/git/trees/${encodeURIComponent(b)}`, { recursive: 1 });
  },

  async getFileContent(owner: string, repo: string, filePath: string, ref?: string): Promise<string> {
    const o = sanitizeRepoSegment(owner);
    const r = sanitizeRepoSegment(repo);
    const cleanPath = sanitizeRepoFilePath(filePath);
    const encodedPath = cleanPath
      .split('/')
      .map((s) => encodeURIComponent(s))
      .join('/');

    const data = await githubGet<{ content?: string; encoding?: string; size?: number; type?: string }>(
      `/repos/${o}/${r}/contents/${encodedPath}`,
      ref ? { ref } : undefined
    );

    if (data.type !== 'file' || !data.content) {
      return '';
    }
    if ((data.size || 0) > 250 * 1024) {
      throw ApiError.badRequest('File exceeds 250 KB safe inspection limit');
    }
    return Buffer.from(data.content, 'base64').toString('utf8');
  },

  async getRepositoryIssues(
    owner: string,
    repo: string,
    options: { state?: 'open' | 'closed' | 'all'; labels?: string; page?: number; perPage?: number } = {}
  ) {
    const o = sanitizeRepoSegment(owner);
    const r = sanitizeRepoSegment(repo);
    const data = await githubGet<Record<string, any>[]>(`/repos/${o}/${r}/issues`, {
      state: options.state || 'open',
      labels: options.labels || undefined,
      page: options.page || 1,
      per_page: Math.min(options.perPage || 20, 50),
      sort: 'updated',
      direction: 'desc',
    });
    // GitHub /issues endpoint includes PRs; exclude PRs when listing issues
    return data.filter((item) => !item.pull_request);
  },

  async getIssue(owner: string, repo: string, issueNumber: number) {
    const o = sanitizeRepoSegment(owner);
    const r = sanitizeRepoSegment(repo);
    return githubGet<Record<string, any>>(`/repos/${o}/${r}/issues/${issueNumber}`);
  },

  async getIssueComments(owner: string, repo: string, issueNumber: number) {
    const o = sanitizeRepoSegment(owner);
    const r = sanitizeRepoSegment(repo);
    return githubGet<Record<string, any>[]>(`/repos/${o}/${r}/issues/${issueNumber}/comments`, {
      per_page: 20,
    });
  },

  async getPullRequests(
    owner: string,
    repo: string,
    state: 'open' | 'closed' | 'all' = 'closed',
    perPage = 10
  ) {
    const o = sanitizeRepoSegment(owner);
    const r = sanitizeRepoSegment(repo);
    return githubGet<Record<string, any>[]>(`/repos/${o}/${r}/pulls`, {
      state,
      sort: 'updated',
      direction: 'desc',
      per_page: Math.min(perPage, 30),
    });
  },

  async getPullRequest(owner: string, repo: string, pullNumber: number) {
    const o = sanitizeRepoSegment(owner);
    const r = sanitizeRepoSegment(repo);
    return githubGet<Record<string, any>>(`/repos/${o}/${r}/pulls/${pullNumber}`);
  },

  async getPullRequestFiles(owner: string, repo: string, pullNumber: number) {
    const o = sanitizeRepoSegment(owner);
    const r = sanitizeRepoSegment(repo);
    return githubGet<Array<{ filename: string; status: string; additions: number; deletions: number }>>(
      `/repos/${o}/${r}/pulls/${pullNumber}/files`,
      { per_page: 25 }
    );
  },

  async searchRepositories(query: string, page = 1, perPage = 15, sort: 'stars' | 'updated' | 'best-match' = 'stars') {
    return githubGet<{ total_count: number; items: Record<string, any>[] }>('/search/repositories', {
      q: query,
      sort: sort === 'best-match' ? undefined : sort,
      order: 'desc',
      page,
      per_page: Math.min(perPage, 40),
    });
  },

  async searchIssues(query: string, page = 1, perPage = 15) {
    return githubGet<{ total_count: number; items: Record<string, any>[] }>('/search/issues', {
      q: `${query} is:issue is:open`,
      sort: 'updated',
      order: 'desc',
      page,
      per_page: Math.min(perPage, 40),
    });
  },
};
