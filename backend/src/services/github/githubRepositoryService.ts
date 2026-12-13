import { DifficultyLevel, GitHubRepositorySummary, ProjectExperienceItem } from '../../types/models';
import { githubApiService } from './githubApiService';
import { githubOAuthService } from './githubOAuthService';
import { mapGitHubRepository } from './repositoryService';

export interface DeepRepositoryAnalysis {
  repositories: GitHubRepositorySummary[];
  languageBytes: Record<string, number>;
  topTopics: string[];
  readmeExcerpts: Array<{ repository: string; excerpt: string }>;
  structureSamples: Array<{ repository: string; topPaths: string[] }>;
  projectExperience: ProjectExperienceItem[];
  totalCommitsSampled: number;
  unavailableNotes: string[];
}

function classifyProjectType(repo: GitHubRepositorySummary, readme: string): string {
  const text = `${repo.name} ${repo.description || ''} ${repo.topics.join(' ')} ${readme.slice(0, 600)}`.toLowerCase();
  if (/(rag|llm|pytorch|tensorflow|machine learning|ml|ai|embedding|neural|huggingface)/.test(text)) {
    return 'AI & Machine Learning';
  }
  if (/(android|ios|flutter|swiftui|react native|mobile|kotlin|apk)/.test(text)) {
    return 'Mobile & Cross-Platform';
  }
  if (/(embedded|firmware|rtos|kernel|compiler|llvm|rust|wasm|c\+\+|driver)/.test(text)) {
    return 'Systems & Embedded';
  }
  if (/(spark|kafka|airflow|etl|data pipeline|warehouse|analytics|pandas)/.test(text)) {
    return 'Data Engineering';
  }
  if (/(express|fastapi|django|flask|spring|graphql|rest|backend|microservice|api|grpc)/.test(text)) {
    return 'Backend & API';
  }
  if (/(react|next|vue|svelte|angular|tailwind|frontend|ui|css|design system)/.test(text)) {
    return 'Frontend & UI';
  }
  if (/(cli|command-line|terminal|docker|kubernetes|terraform|ci\/cd|devops|ansible)/.test(text)) {
    return 'CLI & DevOps';
  }
  if (/(security|crypto|auth|vulnerability|pentest|ctf)/.test(text)) {
    return 'Security & Infrastructure';
  }
  return 'General Software Project';
}

function estimateRepoComplexity(
  repo: GitHubRepositorySummary,
  langCount: number,
  commitCount: number
): DifficultyLevel {
  if (langCount >= 4 || repo.stargazersCount >= 200 || commitCount >= 10) {
    return 'advanced';
  }
  if (langCount >= 2 || commitCount >= 4 || (repo.description && repo.description.length > 40)) {
    return 'intermediate';
  }
  return 'beginner';
}

export const githubRepositoryService = {
  async analyzeUserRepositories(params: {
    uid?: string;
    username: string;
    maxRepos?: number;
  }): Promise<DeepRepositoryAnalysis> {
    const userToken = params.uid ? githubOAuthService.getGitHubToken(params.uid) : null;
    const scopes = params.uid ? githubOAuthService.getGrantedScopes(params.uid) : [];
    const unavailableNotes: string[] = [];

    let rawRepos: Record<string, any>[];
    if (userToken && scopes.includes('repo')) {
      rawRepos = await githubApiService.getAuthenticatedUserRepositories(1, 25, userToken);
    } else {
      rawRepos = await githubApiService.getUserRepositories(params.username, 1, 25, userToken);
      if (userToken && !scopes.includes('repo')) {
        unavailableNotes.push(
          'Private repositories were not inspected because only public GitHub permissions were granted.'
        );
      }
    }

    const repositories = rawRepos.map((r) => mapGitHubRepository(r, false));
    const languageBytes: Record<string, number> = {};
    const topicCounts: Record<string, number> = {};
    const readmeExcerpts: Array<{ repository: string; excerpt: string }> = [];
    const structureSamples: Array<{ repository: string; topPaths: string[] }> = [];
    const projectExperience: ProjectExperienceItem[] = [];
    let totalCommitsSampled = 0;

    const inspectCount = Math.min(params.maxRepos || 6, repositories.length);
    const topRepos = repositories.slice(0, inspectCount);

    await Promise.all(
      topRepos.map(async (repo) => {
        for (const t of repo.topics) {
          topicCounts[t] = (topicCounts[t] || 0) + 1;
        }

        const [langsRes, readmeRes, commitsRes, treeRes] = await Promise.allSettled([
          githubApiService.getRepositoryLanguages(repo.owner.login, repo.name),
          githubApiService.getRepositoryReadme(repo.owner.login, repo.name),
          githubApiService.getRepositoryCommits(
            repo.owner.login,
            repo.name,
            params.username,
            10,
            userToken
          ),
          githubApiService.getRepositoryTree(repo.owner.login, repo.name, repo.defaultBranch),
        ]);

        let repoLangCount = repo.language ? 1 : 0;
        if (langsRes.status === 'fulfilled') {
          repo.languages = langsRes.value;
          repoLangCount = Object.keys(langsRes.value).length || repoLangCount;
          for (const [lang, bytes] of Object.entries(langsRes.value)) {
            languageBytes[lang] = (languageBytes[lang] || 0) + bytes;
          }
        } else if (repo.language) {
          languageBytes[repo.language] = (languageBytes[repo.language] || 0) + 1000;
        }

        const readme = readmeRes.status === 'fulfilled' ? readmeRes.value : '';
        if (readme.trim()) {
          readmeExcerpts.push({
            repository: repo.fullName,
            excerpt: readme.slice(0, 800),
          });
        }

        const commitCount = commitsRes.status === 'fulfilled' ? commitsRes.value.length : 0;
        totalCommitsSampled += commitCount;

        if (treeRes.status === 'fulfilled') {
          structureSamples.push({
            repository: repo.fullName,
            topPaths: treeRes.value.tree
              .slice(0, 20)
              .map((item) => item.path),
          });
        }

        projectExperience.push({
          repositoryName: repo.fullName,
          language: repo.language,
          complexity: estimateRepoComplexity(repo, repoLangCount, commitCount),
          projectType: classifyProjectType(repo, readme),
          summary: repo.description || `${repo.language || 'Multi-language'} repository`,
          stars: repo.stargazersCount,
          forks: repo.forksCount,
          recentCommitCount: commitCount,
        });
      })
    );

    for (const repo of repositories.slice(inspectCount)) {
      if (repo.language) {
        languageBytes[repo.language] = (languageBytes[repo.language] || 0) + 400;
      }
      for (const t of repo.topics) {
        topicCounts[t] = (topicCounts[t] || 0) + 1;
      }
    }

    const topTopics = Object.entries(topicCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([topic]) => topic);

    return {
      repositories,
      languageBytes,
      topTopics,
      readmeExcerpts,
      structureSamples,
      projectExperience,
      totalCommitsSampled,
      unavailableNotes,
    };
  },
};
