import { DeveloperProfile, GitHubIssueSummary } from '../../types/models';
import { issueService } from '../github/issueService';
import { recommendationEngine } from '../intelligence/recommendationEngine';

export interface CrossProjectBucketResult {
  language: string;
  category: string;
  issueCount: number;
  averageMatchScore: number;
  averageReadinessScore: number;
  readyNowCount: number;
  topIssueTitle: string | null;
  source: 'live-github' | 'benchmark-matrix';
}

const CROSS_PROJECT_CASES: Array<{
  language: string;
  category: string;
  issue: GitHubIssueSummary;
}> = [
  {
    language: 'TypeScript',
    category: 'Web Frontend',
    issue: {
      id: 7001,
      number: 11,
      title: 'Implement accessible keyboard shortcut dialog in React',
      body: 'Add React hook and ARIA labels in TypeScript with Vitest unit tests.',
      state: 'open',
      htmlUrl: 'https://github.com/cross-eval/web-ui/issues/11',
      repositoryFullName: 'cross-eval/web-ui',
      repositoryUrl: 'https://github.com/cross-eval/web-ui',
      labels: ['enhancement', 'accessibility'],
      commentsCount: 3,
      createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 86400000).toISOString(),
      author: { login: 'dev', avatarUrl: '' },
      repositoryLanguage: 'TypeScript',
      repositoryTopics: ['react', 'typescript', 'web-platforms'],
    },
  },
  {
    language: 'Python',
    category: 'AI & RAG',
    issue: {
      id: 7002,
      number: 24,
      title: 'Add metadata filter support to FastAPI vector retriever',
      body: 'Support filtering Python RAG chunks by language and file path with pytest coverage.',
      state: 'open',
      htmlUrl: 'https://github.com/cross-eval/py-rag/issues/24',
      repositoryFullName: 'cross-eval/py-rag',
      repositoryUrl: 'https://github.com/cross-eval/py-rag',
      labels: ['enhancement', 'rag', 'python'],
      commentsCount: 5,
      createdAt: new Date(Date.now() - 4 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      author: { login: 'dev', avatarUrl: '' },
      repositoryLanguage: 'Python',
      repositoryTopics: ['python', 'fastapi', 'rag', 'ai'],
    },
  },
  {
    language: 'Go',
    category: 'CLI & DevTools',
    issue: {
      id: 7003,
      number: 56,
      title: 'Add JSON output flag to Go repository linter CLI',
      body: 'Provide structured JSON output in Go CLI for CI/CD integration.',
      state: 'open',
      htmlUrl: 'https://github.com/cross-eval/go-lint/issues/56',
      repositoryFullName: 'cross-eval/go-lint',
      repositoryUrl: 'https://github.com/cross-eval/go-lint',
      labels: ['help wanted', 'cli', 'ci'],
      commentsCount: 2,
      createdAt: new Date(Date.now() - 6 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      author: { login: 'dev', avatarUrl: '' },
      repositoryLanguage: 'Go',
      repositoryTopics: ['golang', 'cli', 'developer-tools'],
    },
  },
  {
    language: 'Rust',
    category: 'Systems',
    issue: {
      id: 7004,
      number: 92,
      title: 'Improve error diagnostics for Rust parser configuration',
      body: 'Return clear line and column context on invalid TOML schema in Rust.',
      state: 'open',
      htmlUrl: 'https://github.com/cross-eval/rs-parse/issues/92',
      repositoryFullName: 'cross-eval/rs-parse',
      repositoryUrl: 'https://github.com/cross-eval/rs-parse',
      labels: ['good first issue', 'rust'],
      commentsCount: 1,
      createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 1 * 86400000).toISOString(),
      author: { login: 'dev', avatarUrl: '' },
      repositoryLanguage: 'Rust',
      repositoryTopics: ['rust', 'cli'],
    },
  },
  {
    language: 'Java',
    category: 'Backend APIs',
    issue: {
      id: 7005,
      number: 38,
      title: 'Add REST API pagination validation in Java service',
      body: 'Validate page and size query bounds in Java HTTP controller and add unit tests.',
      state: 'open',
      htmlUrl: 'https://github.com/cross-eval/java-api/issues/38',
      repositoryFullName: 'cross-eval/java-api',
      repositoryUrl: 'https://github.com/cross-eval/java-api',
      labels: ['bug', 'api'],
      commentsCount: 3,
      createdAt: new Date(Date.now() - 7 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 3 * 86400000).toISOString(),
      author: { login: 'dev', avatarUrl: '' },
      repositoryLanguage: 'Java',
      repositoryTopics: ['java', 'rest-api', 'backend'],
    },
  },
];

export const crossProjectService = {
  async runCrossProjectEvaluation(params: {
    profile?: Partial<DeveloperProfile> | null;
    useLiveGitHub?: boolean;
  }): Promise<{
    buckets: CrossProjectBucketResult[];
    languagesTested: string[];
    categoriesTested: string[];
    overallMeanScore: number;
    note: string;
  }> {
    const profile: Partial<DeveloperProfile> = params.profile || {
      programmingLanguages: ['TypeScript', 'Python'],
      frameworks: ['React', 'Express'],
      skills: ['TypeScript', 'React', 'REST APIs', 'Testing', 'Python'],
      interests: ['Developer Tools', 'Web Platforms', 'AI'],
      experienceLevel: 'intermediate',
      preferredDifficulty: 'intermediate',
    };

    const buckets: CrossProjectBucketResult[] = [];

    for (const item of CROSS_PROJECT_CASES) {
      let issuesToScore: GitHubIssueSummary[] = [item.issue];
      let source: 'live-github' | 'benchmark-matrix' = 'benchmark-matrix';

      if (params.useLiveGitHub) {
        try {
          const live = await issueService.searchIssues({
            language: item.language,
            perPage: 4,
          });
          if (!live.isDemoFallback && live.issues.length > 0) {
            issuesToScore = live.issues;
            source = 'live-github';
          }
        } catch {
          // Keep benchmark-matrix item if GitHub rate-limits
        }
      }

      const breakdowns = issuesToScore.map((iss) =>
        recommendationEngine.scoreIssue(iss, profile)
      );
      const avgMatch = Math.round(
        breakdowns.reduce((a, b) => a + b.overallScore, 0) / breakdowns.length
      );
      const avgReadiness = Math.round(
        breakdowns.reduce((a, b) => a + b.readiness.readinessScore, 0) / breakdowns.length
      );
      const readyNowCount = breakdowns.filter((b) => b.readiness.status === 'Ready Now').length;

      buckets.push({
        language: item.language,
        category: item.category,
        issueCount: issuesToScore.length,
        averageMatchScore: avgMatch,
        averageReadinessScore: avgReadiness,
        readyNowCount,
        topIssueTitle: issuesToScore[0]?.title || null,
        source,
      });
    }

    const overallMeanScore =
      buckets.length > 0
        ? Math.round(buckets.reduce((a, b) => a + b.averageMatchScore, 0) / buckets.length)
        : 0;

    return {
      buckets,
      languagesTested: buckets.map((b) => b.language),
      categoriesTested: buckets.map((b) => b.category),
      overallMeanScore,
      note: params.useLiveGitHub
        ? 'Evaluated across 5 languages/categories using live GitHub issues where available, falling back to the cross-project matrix if rate-limited.'
        : 'Evaluated deterministically across 5 languages and 5 project categories without project-specific hardcoding.',
    };
  },
};
