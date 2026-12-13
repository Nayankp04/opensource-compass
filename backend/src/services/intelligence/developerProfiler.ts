import { DeveloperProfile, ExperienceLevel } from '../../types/models';
import { githubApiService } from '../github/githubApiService';
import { mapGitHubRepository, mapGitHubUser } from '../github/repositoryService';
import { extractSkillsFromText } from './skillExtractor';

export interface ProfileAnalysisResult {
  githubUser: ReturnType<typeof mapGitHubUser>;
  inferredProfile: Partial<DeveloperProfile>;
  languageDistribution: Array<{ language: string; bytes: number; percentage: number }>;
  skillCategories: Array<{ category: string; skills: string[] }>;
  suggestedSkillsToImprove: string[];
  evidenceNote: string;
}

export const developerProfiler = {
  async analyzeGitHubUsername(username: string): Promise<ProfileAnalysisResult> {
    const [rawUser, rawRepos] = await Promise.all([
      githubApiService.getUser(username),
      githubApiService.getUserRepositories(username, 1, 25),
    ]);

    const githubUser = mapGitHubUser(rawUser, false);
    const repos = rawRepos.map((r) => mapGitHubRepository(r, false));

    const languageBytes: Record<string, number> = {};
    const topicCounts: Record<string, number> = {};
    const textCorpora: string[] = [];

    // Fetch language breakdown for up to top 8 repositories to stay courteous to GitHub rate limits
    const topRepos = repos.slice(0, 8);
    await Promise.all(
      topRepos.map(async (repo) => {
        if (repo.description) textCorpora.push(repo.description);
        for (const t of repo.topics) {
          topicCounts[t] = (topicCounts[t] || 0) + 1;
          textCorpora.push(t);
        }
        try {
          const langs = await githubApiService.getRepositoryLanguages(repo.owner.login, repo.name);
          for (const [lang, bytes] of Object.entries(langs)) {
            languageBytes[lang] = (languageBytes[lang] || 0) + bytes;
          }
        } catch {
          if (repo.language) {
            languageBytes[repo.language] = (languageBytes[repo.language] || 0) + 1000;
          }
        }
      })
    );

    // Also include primary language of remaining repos
    for (const repo of repos.slice(8)) {
      if (repo.language) {
        languageBytes[repo.language] = (languageBytes[repo.language] || 0) + 500;
      }
      if (repo.description) textCorpora.push(repo.description);
      for (const t of repo.topics) {
        topicCounts[t] = (topicCounts[t] || 0) + 1;
      }
    }

    const totalBytes = Object.values(languageBytes).reduce((acc, b) => acc + b, 0) || 1;
    const languageDistribution = Object.entries(languageBytes)
      .sort((a, b) => b[1] - a[1])
      .map(([language, bytes]) => ({
        language,
        bytes,
        percentage: Math.round((bytes / totalBytes) * 1000) / 10,
      }));

    const extracted = extractSkillsFromText(
      [...textCorpora, ...languageDistribution.map((l) => l.language)].join(' ')
    );

    const observedLanguages = languageDistribution.map((l) => l.language);
    const inferredSkills = Array.from(new Set([...observedLanguages, ...extracted.allSkills]));

    const topTopics = Object.entries(topicCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([topic]) => topic);

    // Experience indicator is purely a heuristic based on account age & multi-language breadth, NOT proof of proficiency
    const accountYears = Math.max(
      0,
      (Date.now() - new Date(githubUser.createdAt).getTime()) / (365 * 86400000)
    );
    let experienceLevel: ExperienceLevel = 'beginner';
    if (accountYears >= 3 && observedLanguages.length >= 3 && repos.length >= 10) {
      experienceLevel = 'advanced';
    } else if (accountYears >= 1 && (observedLanguages.length >= 2 || repos.length >= 4)) {
      experienceLevel = 'intermediate';
    }

    const suggestedSkillsToImprove: string[] = [];
    if (!inferredSkills.includes('Testing')) suggestedSkillsToImprove.push('Testing');
    if (!inferredSkills.includes('CI/CD')) suggestedSkillsToImprove.push('CI/CD');
    if (!inferredSkills.includes('TypeScript') && observedLanguages.includes('JavaScript')) {
      suggestedSkillsToImprove.push('TypeScript');
    }
    if (!inferredSkills.includes('Docker')) suggestedSkillsToImprove.push('Docker');
    if (!inferredSkills.includes('Accessibility') && extracted.frameworks.includes('React')) {
      suggestedSkillsToImprove.push('Accessibility');
    }

    const evidenceNote =
      'Observed from public GitHub repository metadata, language bytes, descriptions, and topics. Public repository counts, stars, and commit history do not directly prove coding proficiency; please review and refine your declared skills.';

    return {
      githubUser,
      inferredProfile: {
        githubUsername: githubUser.login,
        programmingLanguages: observedLanguages.slice(0, 10),
        frameworks: extracted.frameworks,
        databases: extracted.databases,
        inferredSkills,
        interests: topTopics.length > 0 ? topTopics : ['Open Source', 'Web Development'],
        experienceLevel,
        observedEvidence: {
          repoCount: repos.length,
          languageBytes,
          topTopics,
          analyzedRepositories: topRepos.map((r) => r.fullName),
          note: evidenceNote,
        },
        profileLastAnalyzedAt: new Date().toISOString(),
      },
      languageDistribution,
      skillCategories: [
        { category: 'Languages', skills: observedLanguages.slice(0, 10) },
        { category: 'Frameworks & Libraries', skills: extracted.frameworks },
        { category: 'Databases', skills: extracted.databases },
        { category: 'Engineering Concepts', skills: extracted.concepts },
      ],
      suggestedSkillsToImprove,
      evidenceNote,
    };
  },
};
