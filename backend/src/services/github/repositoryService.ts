import { GitHubRepositorySummary, GitHubUserSummary } from '../../types/models';
import { githubApiService } from './githubApiService';
import { filterEnglishRepositories } from '../../utils/englishFilter';
import { logger } from '../../utils/logger';

export function mapGitHubUser(raw: Record<string, any>, isDemoData = false): GitHubUserSummary {
  return {
    login: raw.login,
    name: raw.name ?? null,
    avatarUrl: raw.avatar_url || 'https://avatars.githubusercontent.com/u/583231?v=4',
    bio: raw.bio ?? null,
    htmlUrl: raw.html_url || `https://github.com/${raw.login}`,
    publicRepos: raw.public_repos ?? 0,
    followers: raw.followers ?? 0,
    following: raw.following ?? 0,
    location: raw.location ?? null,
    company: raw.company ?? null,
    createdAt: raw.created_at || new Date().toISOString(),
    isDemoData,
  };
}

export function mapGitHubRepository(
  raw: Record<string, any>,
  isDemoData = false
): GitHubRepositorySummary {
  return {
    id: raw.id,
    name: raw.name,
    fullName: raw.full_name,
    owner: {
      login: raw.owner?.login || raw.full_name?.split('/')[0] || 'unknown',
      avatarUrl: raw.owner?.avatar_url || '',
    },
    description: raw.description ?? null,
    htmlUrl: raw.html_url,
    language: raw.language ?? null,
    stargazersCount: raw.stargazers_count ?? 0,
    forksCount: raw.forks_count ?? 0,
    openIssuesCount: raw.open_issues_count ?? 0,
    topics: Array.isArray(raw.topics) ? raw.topics : [],
    updatedAt: raw.updated_at || new Date().toISOString(),
    pushedAt: raw.pushed_at || raw.updated_at || new Date().toISOString(),
    defaultBranch: raw.default_branch || 'main',
    license: raw.license?.spdx_id || raw.license?.name || null,
    isDemoData,
  };
}

export const DEMO_REPOSITORIES: GitHubRepositorySummary[] = [
  {
    id: 990001,
    name: 'sample-react-ui-kit',
    fullName: 'demo-org/sample-react-ui-kit',
    owner: { login: 'demo-org', avatarUrl: 'https://avatars.githubusercontent.com/u/583231?v=4' },
    description: '[Sample Demo Data] Accessible React & TypeScript component library with Tailwind CSS primitives.',
    htmlUrl: 'https://github.com/facebook/react',
    language: 'TypeScript',
    stargazersCount: 4820,
    forksCount: 410,
    openIssuesCount: 28,
    topics: ['react', 'typescript', 'tailwindcss', 'design-system', 'accessibility'],
    updatedAt: new Date().toISOString(),
    pushedAt: new Date().toISOString(),
    defaultBranch: 'main',
    license: 'MIT',
    isDemoData: true,
  },
  {
    id: 990002,
    name: 'sample-api-gateway',
    fullName: 'demo-org/sample-api-gateway',
    owner: { login: 'demo-org', avatarUrl: 'https://avatars.githubusercontent.com/u/583231?v=4' },
    description: '[Sample Demo Data] Lightweight Express & Zod REST API starter with rate limiting and OpenAPI specs.',
    htmlUrl: 'https://github.com/expressjs/express',
    language: 'TypeScript',
    stargazersCount: 2390,
    forksCount: 215,
    openIssuesCount: 19,
    topics: ['nodejs', 'express', 'rest-api', 'zod', 'backend'],
    updatedAt: new Date().toISOString(),
    pushedAt: new Date().toISOString(),
    defaultBranch: 'main',
    license: 'MIT',
    isDemoData: true,
  },
  {
    id: 990003,
    name: 'sample-rag-toolkit',
    fullName: 'demo-org/sample-rag-toolkit',
    owner: { login: 'demo-org', avatarUrl: 'https://avatars.githubusercontent.com/u/583231?v=4' },
    description: '[Sample Demo Data] Modular Python & FastAPI retrieval toolkit for code chunking and semantic search.',
    htmlUrl: 'https://github.com/fastapi/fastapi',
    language: 'Python',
    stargazersCount: 6150,
    forksCount: 540,
    openIssuesCount: 42,
    topics: ['python', 'fastapi', 'rag', 'ai', 'vector-search'],
    updatedAt: new Date().toISOString(),
    pushedAt: new Date().toISOString(),
    defaultBranch: 'main',
    license: 'Apache-2.0',
    isDemoData: true,
  },
];

export const repositoryService = {
  async getProfile(username: string): Promise<GitHubUserSummary> {
    const raw = await githubApiService.getUser(username);
    return mapGitHubUser(raw, false);
  },

  async getUserRepositories(username: string, page = 1, perPage = 30): Promise<GitHubRepositorySummary[]> {
    const rawList = await githubApiService.getUserRepositories(username, page, perPage);
    return rawList.map((r) => mapGitHubRepository(r, false));
  },

  async getRepositoryDetails(owner: string, repo: string) {
    const [rawRepo, languages, readme, pullRequests, contributors] = await Promise.all([
      githubApiService.getRepository(owner, repo),
      githubApiService.getRepositoryLanguages(owner, repo).catch(() => ({})),
      githubApiService.getRepositoryReadme(owner, repo).catch(() => ''),
      githubApiService.getPullRequests(owner, repo, 'closed', 6).catch(() => []),
      githubApiService.getRepositoryContributors(owner, repo, 8).catch(() => []),
    ]);

    const mapped = mapGitHubRepository(rawRepo, false);
    mapped.languages = languages;

    return {
      repository: mapped,
      readme,
      contributors: contributors.map((c) => ({
        login: c.login || 'contributor',
        avatarUrl: c.avatar_url || '',
        contributions: c.contributions ?? 0,
        htmlUrl: c.html_url || `https://github.com/${c.login || ''}`,
      })),
      recentPullRequests: pullRequests.map((pr) => ({
        id: pr.id,
        number: pr.number,
        title: pr.title,
        state: pr.state,
        mergedAt: pr.merged_at,
        htmlUrl: pr.html_url,
        user: pr.user?.login || 'unknown',
        createdAt: pr.created_at,
      })),
    };
  },

  async searchRepositories(params: {
    query?: string;
    language?: string;
    topic?: string;
    minStars?: number;
    category?: string;
    activity?: 'active' | 'recent' | 'any';
    page?: number;
    perPage?: number;
  }): Promise<{ totalCount: number; repositories: GitHubRepositorySummary[]; isDemoFallback: boolean }> {
    const parts: string[] = [];
    if (params.query?.trim()) {
      parts.push(params.query.trim());
    }
    if (params.category?.trim() && params.category !== 'all') {
      parts.push(params.category.trim());
    }
    if (params.language?.trim() && params.language !== 'all') {
      parts.push(`language:${params.language.trim()}`);
    }
    if (params.topic?.trim()) {
      parts.push(`topic:${params.topic.trim().toLowerCase()}`);
    }
    if (params.minStars && params.minStars > 0) {
      parts.push(`stars:>=${params.minStars}`);
    } else {
      parts.push('stars:>=50');
    }

    if (params.activity === 'active') {
      const d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      parts.push(`pushed:>=${d}`);
    } else if (params.activity === 'recent') {
      const d = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      parts.push(`pushed:>=${d}`);
    }

    const q = parts.length > 0 ? parts.join(' ') : 'stars:>=500';
    const requested = params.perPage || 15;

    const res = await githubApiService.searchRepositories(
      q,
      params.page || 1,
      Math.min(40, Math.max(requested * 2, 30)),
      'stars',
    );
    return {
      totalCount: res.total_count,
      repositories: filterEnglishRepositories(
        res.items.map((item) => mapGitHubRepository(item, false)),
      ).slice(0, requested),
      isDemoFallback: false,
    };
  },
};
