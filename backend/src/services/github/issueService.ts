import { GitHubIssueSummary, GitHubPullRequestSummary } from '../../types/models';
import { githubApiService } from './githubApiService';
import { filterEnglishIssues } from '../../utils/englishFilter';
import { logger } from '../../utils/logger';

function extractRepoFullNameFromIssue(raw: Record<string, any>): string {
  if (raw.repository_url) {
    const match = String(raw.repository_url).match(/repos\/([^/]+\/[^/]+)$/);
    if (match) return match[1];
  }
  if (raw.html_url) {
    const match = String(raw.html_url).match(/github\.com\/([^/]+\/[^/]+)\//);
    if (match) return match[1];
  }
  return 'unknown/repository';
}

export function mapGitHubIssue(
  raw: Record<string, any>,
  repoOverride?: string,
  isDemoData = false
): GitHubIssueSummary {
  const repositoryFullName = repoOverride || extractRepoFullNameFromIssue(raw);
  const labels = Array.isArray(raw.labels)
    ? raw.labels.map((l: any) => (typeof l === 'string' ? l : l?.name)).filter(Boolean)
    : [];

  return {
    id: raw.id,
    number: raw.number,
    title: raw.title || 'Untitled issue',
    body: raw.body || '',
    state: raw.state === 'closed' ? 'closed' : 'open',
    htmlUrl: raw.html_url || `https://github.com/${repositoryFullName}/issues/${raw.number}`,
    repositoryFullName,
    repositoryUrl: `https://github.com/${repositoryFullName}`,
    labels,
    commentsCount: raw.comments ?? 0,
    createdAt: raw.created_at || new Date().toISOString(),
    updatedAt: raw.updated_at || new Date().toISOString(),
    author: {
      login: raw.user?.login || 'contributor',
      avatarUrl: raw.user?.avatar_url || '',
    },
    isDemoData,
  };
}

export const DEMO_ISSUES: GitHubIssueSummary[] = [
  {
    id: 880001,
    number: 142,
    title: '[Sample Demo Issue] Add keyboard navigation and ARIA roles to DropdownMenu component',
    body: 'Users navigating with Tab and Arrow keys cannot select nested menu items in TypeScript/React. Need to handle onKeyDown for ArrowUp, ArrowDown, Escape, and add unit tests with Vitest.',
    state: 'open',
    htmlUrl: 'https://github.com/demo-org/sample-react-ui-kit/issues/142',
    repositoryFullName: 'demo-org/sample-react-ui-kit',
    repositoryUrl: 'https://github.com/demo-org/sample-react-ui-kit',
    labels: ['enhancement', 'accessibility', 'good first issue'],
    commentsCount: 4,
    createdAt: new Date(Date.now() - 4 * 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 86400000).toISOString(),
    author: { login: 'maintainer-alex', avatarUrl: 'https://avatars.githubusercontent.com/u/583231?v=4' },
    repositoryLanguage: 'TypeScript',
    repositoryTopics: ['react', 'typescript', 'accessibility'],
    isDemoData: true,
  },
  {
    id: 880002,
    number: 89,
    title: '[Sample Demo Issue] Fix rate-limiter middleware returning 500 on malformed IPv6 X-Forwarded-For header',
    body: 'In Express + Node.js behind a reverse proxy, requests with comma-separated IPv6 addresses trigger an unhandled Zod/parser exception. We should normalize the IP parser and add supertest coverage.',
    state: 'open',
    htmlUrl: 'https://github.com/demo-org/sample-api-gateway/issues/89',
    repositoryFullName: 'demo-org/sample-api-gateway',
    repositoryUrl: 'https://github.com/demo-org/sample-api-gateway',
    labels: ['bug', 'help wanted', 'backend'],
    commentsCount: 6,
    createdAt: new Date(Date.now() - 6 * 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    author: { login: 'core-dev', avatarUrl: 'https://avatars.githubusercontent.com/u/583231?v=4' },
    repositoryLanguage: 'TypeScript',
    repositoryTopics: ['nodejs', 'express', 'rest-api'],
    isDemoData: true,
  },
  {
    id: 880003,
    number: 215,
    title: '[Sample Demo Issue] Improve Python AST chunker to preserve async function docstrings and signatures',
    body: 'Currently the chunker splits long async FastAPI route handlers mid-signature. Update AST splitting logic to keep function decorators and docstrings attached to the chunk metadata.',
    state: 'open',
    htmlUrl: 'https://github.com/demo-org/sample-rag-toolkit/issues/215',
    repositoryFullName: 'demo-org/sample-rag-toolkit',
    repositoryUrl: 'https://github.com/demo-org/sample-rag-toolkit',
    labels: ['enhancement', 'python', 'rag'],
    commentsCount: 3,
    createdAt: new Date(Date.now() - 9 * 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    author: { login: 'ml-engineer', avatarUrl: 'https://avatars.githubusercontent.com/u/583231?v=4' },
    repositoryLanguage: 'Python',
    repositoryTopics: ['python', 'fastapi', 'rag', 'ai'],
    isDemoData: true,
  },
];

export const issueService = {
  async getRepositoryIssues(
    owner: string,
    repo: string,
    options: { state?: 'open' | 'closed' | 'all'; labels?: string; page?: number; perPage?: number } = {}
  ): Promise<GitHubIssueSummary[]> {
    const requested = options.perPage || 20;
    const raw = await githubApiService.getRepositoryIssues(owner, repo, {
      ...options,
      perPage: Math.min(50, Math.max(requested * 2, 25)),
    });
    const fullName = `${owner}/${repo}`;
    return filterEnglishIssues(raw.map((item) => mapGitHubIssue(item, fullName, false))).slice(
      0,
      requested,
    );
  },

  async getIssueWithContext(owner: string, repo: string, issueNumber: number) {
    const fullName = `${owner}/${repo}`;
    const [rawIssue, comments, repoInfo, closedPrs] = await Promise.all([
      githubApiService.getIssue(owner, repo, issueNumber),
      githubApiService.getIssueComments(owner, repo, issueNumber).catch(() => []),
      githubApiService.getRepository(owner, repo).catch(() => null),
      githubApiService.getPullRequests(owner, repo, 'closed', 5).catch(() => []),
    ]);

    const mergedPrs: GitHubPullRequestSummary[] = [];
    for (const pr of closedPrs.filter((p) => p.merged_at).slice(0, 3)) {
      const files = await githubApiService
        .getPullRequestFiles(owner, repo, pr.number)
        .catch(() => []);
      mergedPrs.push({
        id: pr.id,
        number: pr.number,
        title: pr.title,
        state: pr.state,
        mergedAt: pr.merged_at,
        htmlUrl: pr.html_url,
        user: pr.user?.login || 'unknown',
        createdAt: pr.created_at,
        changedFiles: files.map((f) => f.filename),
      });
    }

    const issue = mapGitHubIssue(rawIssue, fullName, false);
    issue.repositoryLanguage = repoInfo?.language || null;
    issue.repositoryTopics = Array.isArray(repoInfo?.topics) ? repoInfo.topics : [];

    return {
      issue,
      comments: comments.map((c) => ({
        id: c.id,
        author: c.user?.login || 'user',
        avatarUrl: c.user?.avatar_url || '',
        body: c.body || '',
        createdAt: c.created_at,
      })),
      relatedMergedPullRequests: mergedPrs,
    };
  },

  async searchIssues(params: {
    query?: string;
    language?: string;
    repository?: string;
    label?: string;
    goodFirstIssue?: boolean;
    helpWanted?: boolean;
    page?: number;
    perPage?: number;
  }): Promise<{ totalCount: number; issues: GitHubIssueSummary[]; isDemoFallback: boolean }> {
    const parts: string[] = [];

    if (params.query?.trim()) {
      parts.push(params.query.trim());
    }
    if (params.repository?.trim()) {
      parts.push(`repo:${params.repository.trim()}`);
    }
    if (params.language?.trim() && params.language !== 'all') {
      parts.push(`language:${params.language.trim()}`);
    }
    if (params.goodFirstIssue) {
      parts.push('label:"good first issue"');
    }
    if (params.helpWanted) {
      parts.push('label:"help wanted"');
    }
    if (params.label?.trim()) {
      parts.push(`label:"${params.label.trim()}"`);
    }

    const q = parts.length > 0 ? parts.join(' ') : 'stars:>200';
    const requested = params.perPage || 15;

    const res = await githubApiService.searchIssues(
      q,
      params.page || 1,
      Math.min(40, Math.max(requested * 2, 30)),
    );
    const issues = filterEnglishIssues(
      res.items.map((item) => {
        const mapped = mapGitHubIssue(item, undefined, false);
        if (params.language && params.language !== 'all') {
          mapped.repositoryLanguage = params.language;
        }
        return mapped;
      }),
    ).slice(0, requested);
    return {
      totalCount: res.total_count,
      issues,
      isDemoFallback: false,
    };
  },
};
