import { getAIStatusConfig } from '../../config/aiConfig';
import {
  DeveloperProfile,
  DeveloperReadinessAssessment,
  DifficultyLevel,
  GitHubRepositorySummary,
  MatchWeights,
} from '../../types/models';
import { groqIntelligenceService } from '../ai/groqIntelligenceService';
import { githubApiService } from '../github/githubApiService';
import { DEMO_REPOSITORIES, mapGitHubRepository } from '../github/repositoryService';
import { filterEnglishRepositories } from '../../utils/englishFilter';
import { DEFAULT_MATCH_WEIGHTS } from './issueMatchingService';
import { assessDeveloperReadiness } from './readinessAssessor';

export interface PersonalizedRepositoryRecommendation {
  repository: GitHubRepositorySummary;
  matchScore: number;
  scoreBreakdown: Record<string, number>;
  weightsUsed: MatchWeights;
  matchingSkills: string[];
  missingSkills: string[];
  estimatedDifficulty: DifficultyLevel;
  readiness: DeveloperReadinessAssessment;
  explanation: string;
  matchingStrengths: string[];
  cautions: string[];
  recommendedEntryPoint: string;
  generatedBy: 'groq' | 'heuristic';
}

function getProfileSkills(profile: DeveloperProfile): string[] {
  return Array.from(
    new Set([
      ...(profile.confirmedSkills || []),
      ...(profile.probableSkills || []),
      ...(profile.inferredSkills || []),
      ...(profile.declaredSkills || []),
      ...(profile.skills || []),
    ]),
  );
}

function scoreRepositoryDeterministically(
  repo: GitHubRepositorySummary,
  profile: DeveloperProfile,
  weights: MatchWeights,
) {
  const devSkills = getProfileSkills(profile);
  const devSkillsLower = new Set(devSkills.map((s) => s.toLowerCase()));
  const devLanguages = [
    ...(profile.primaryLanguages || []),
    ...(profile.secondaryLanguages || []),
    ...(profile.programmingLanguages || []),
  ].map((l) => l.toLowerCase());

  const repoTags = Array.from(
    new Set([repo.language, ...repo.topics].filter(Boolean) as string[]),
  );
  const matchingSkills = repoTags.filter((tag) => devSkillsLower.has(tag.toLowerCase()));
  const missingSkills = repoTags
    .filter((tag) => !devSkillsLower.has(tag.toLowerCase()))
    .slice(0, 4);

  const skillCompatibility = repoTags.length
    ? Math.min(1, matchingSkills.length / Math.max(1, Math.min(repoTags.length, 4)))
    : 0.4;

  const repoLang = (repo.language || '').toLowerCase();
  const languageFit = repoLang && devLanguages.includes(repoLang) ? 1 : repoLang ? 0.35 : 0.5;

  const estimatedDifficulty: DifficultyLevel =
    repo.stargazersCount > 15000 ? 'advanced' : repo.stargazersCount > 1500 ? 'intermediate' : 'beginner';

  const rawLevel = profile.developerLevel || profile.experienceLevel || 'intermediate';
  const devLevel: DifficultyLevel =
    rawLevel === 'beginner' || rawLevel === 'intermediate' || rawLevel === 'advanced'
      ? rawLevel
      : 'intermediate';
  const rank: Record<DifficultyLevel, number> = { beginner: 1, intermediate: 2, advanced: 3 };
  const diff = Math.abs(rank[devLevel] - rank[estimatedDifficulty]);
  const complexitySuitability = diff === 0 ? 1 : diff === 1 ? 0.65 : 0.3;

  const daysSinceUpdate = Math.max(
    0,
    (Date.now() - new Date(repo.updatedAt).getTime()) / (1000 * 60 * 60 * 24),
  );
  const activitySuitability =
    daysSinceUpdate <= 14 && repo.openIssuesCount > 0
      ? 0.95
      : daysSinceUpdate <= 60
        ? 0.75
        : 0.45;

  const interestMatch = (profile.interests || []).some((interest) =>
    `${repo.name} ${repo.description || ''} ${repo.topics.join(' ')}`
      .toLowerCase()
      .includes(interest.toLowerCase()),
  )
    ? 0.95
    : 0.45;

  const experienceCompatibility = Number(((complexitySuitability + languageFit) / 2).toFixed(2));

  const matchScore = Number(
    (
      skillCompatibility * weights.skillCompatibility +
      complexitySuitability * weights.complexitySuitability +
      interestMatch * weights.interestMatch +
      activitySuitability * weights.activitySuitability +
      experienceCompatibility * weights.experienceCompatibility
    ).toFixed(3),
  );

  const readiness = assessDeveloperReadiness({
    profile,
    requiredSkills: repoTags.length > 0 ? repoTags : ['Git'],
    estimatedDifficulty,
    repositoryFullName: repo.fullName,
    repositoryLanguage: repo.language,
  });

  return {
    matchScore,
    scoreBreakdown: {
      skillCompatibility: Number(skillCompatibility.toFixed(2)),
      complexitySuitability: Number(complexitySuitability.toFixed(2)),
      interestMatch: Number(interestMatch.toFixed(2)),
      activitySuitability: Number(activitySuitability.toFixed(2)),
      experienceCompatibility,
    },
    matchingSkills,
    missingSkills,
    estimatedDifficulty,
    readiness,
  };
}

export const repositoryRecommendationService = {
  async recommendForDeveloper(params: {
    profile: DeveloperProfile;
    query?: string;
    language?: string;
    limit?: number;
    weights?: Partial<MatchWeights>;
    enrichTopNWithGroq?: number;
  }): Promise<{
    recommendations: PersonalizedRepositoryRecommendation[];
    weightsUsed: MatchWeights;
    isDemoFallback: boolean;
  }> {
    const weights: MatchWeights = {
      ...DEFAULT_MATCH_WEIGHTS,
      ...(params.weights || {}),
    };
    const limit = Math.min(Math.max(params.limit || 8, 1), 20);
    const primaryLang =
      params.language ||
      params.profile.primaryLanguages?.[0] ||
      params.profile.programmingLanguages?.[0];

    const interestTerm = params.query?.trim() || params.profile.interests?.[0]?.trim() || '';
    const candidateQueries = [
      [
        interestTerm,
        primaryLang ? `language:${primaryLang}` : '',
        'good-first-issues:>0',
        'stars:>=20',
      ]
        .filter(Boolean)
        .join(' '),
      [primaryLang ? `language:${primaryLang}` : '', 'good-first-issues:>0', 'stars:>=25']
        .filter(Boolean)
        .join(' '),
      [primaryLang ? `language:${primaryLang}` : '', 'stars:>=50'].filter(Boolean).join(' '),
      'good-first-issues:>1 stars:>=100',
    ].filter((q, idx, arr) => Boolean(q) && arr.indexOf(q) === idx);

    let repos: GitHubRepositorySummary[] = [];
    let isDemoFallback = false;

    try {
      const seenRepoIds = new Set<number>();
      for (const q of candidateQueries) {
        const searchRes = await githubApiService.searchRepositories(
          q,
          1,
          Math.min(40, Math.max(limit * 3, 25)),
          'stars',
        );
        const mapped = filterEnglishRepositories(
          (searchRes.items || [])
            .filter((r) => !r.archived)
            .map((r) => mapGitHubRepository(r)),
        );
        const externalOnly = params.profile.githubUsername
          ? mapped.filter(
              (r) => r.owner.login.toLowerCase() !== params.profile.githubUsername?.toLowerCase(),
            )
          : mapped;
        const picked = externalOnly.length > 0 ? externalOnly : mapped;
        for (const repoItem of picked) {
          if (!seenRepoIds.has(repoItem.id)) {
            seenRepoIds.add(repoItem.id);
            repos.push(repoItem);
          }
        }
        if (repos.length >= Math.max(limit, 6)) {
          break;
        }
      }
    } catch {
      repos = DEMO_REPOSITORIES;
      isDemoFallback = true;
    }

    if (repos.length === 0) {
      repos = DEMO_REPOSITORIES;
      isDemoFallback = true;
    }

    const scored = repos
      .map((repository) => {
        const scoring = scoreRepositoryDeterministically(repository, params.profile, weights);
        return {
          repository,
          ...scoring,
        };
      })
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, limit);

    const aiStatus = getAIStatusConfig();
    const enrichCount =
      aiStatus.activeProvider === 'groq' && groqIntelligenceService.isConfigured()
        ? Math.min(params.enrichTopNWithGroq ?? 3, scored.length)
        : 0;

    const devLevel: DifficultyLevel =
      params.profile.developerLevel === 'beginner' ||
      params.profile.developerLevel === 'intermediate' ||
      params.profile.developerLevel === 'advanced'
        ? params.profile.developerLevel
        : params.profile.experienceLevel || 'intermediate';

    const recommendations: PersonalizedRepositoryRecommendation[] = await Promise.all(
      scored.map(async (item, index) => {
        const fallbackStrengths =
          item.matchingSkills.length > 0
            ? item.matchingSkills
            : [
                item.repository.language || 'Open-source stack',
                `${item.repository.openIssuesCount} open issues`,
              ];
        const fallbackExplanation = `Matches ${item.matchingSkills.join(', ') || item.repository.language || 'your stack'} (${Math.round(item.matchScore * 100)}% fit) for a ${devLevel} developer. Readiness: ${item.readiness.status} (${item.readiness.readinessScore}/100).`;

        if (index < enrichCount) {
          try {
            const groqExp = await groqIntelligenceService.generateRepositoryRecommendationExplanation({
              repository: item.repository,
              developerLevel: devLevel,
              confirmedSkills: params.profile.confirmedSkills || getProfileSkills(params.profile),
              matchScore: item.matchScore,
              scoreBreakdown: item.scoreBreakdown,
            });
            return {
              repository: item.repository,
              matchScore: item.matchScore,
              scoreBreakdown: item.scoreBreakdown,
              weightsUsed: weights,
              matchingSkills: item.matchingSkills,
              missingSkills: item.missingSkills,
              estimatedDifficulty: item.estimatedDifficulty,
              readiness: item.readiness,
              explanation: groqExp.explanation,
              matchingStrengths: groqExp.matchingStrengths.length
                ? groqExp.matchingStrengths
                : fallbackStrengths,
              cautions: groqExp.cautions,
              recommendedEntryPoint: groqExp.recommendedEntryPoint,
              generatedBy: 'groq',
            };
          } catch {
            // Fall back to deterministic explanation without blocking the list
          }
        }

        return {
          repository: item.repository,
          matchScore: item.matchScore,
          scoreBreakdown: item.scoreBreakdown,
          weightsUsed: weights,
          matchingSkills: item.matchingSkills,
          missingSkills: item.missingSkills,
          estimatedDifficulty: item.estimatedDifficulty,
          readiness: item.readiness,
          explanation: fallbackExplanation,
          matchingStrengths: fallbackStrengths,
          cautions: item.missingSkills.length
            ? [`Familiarize yourself with: ${item.missingSkills.join(', ')}`]
            : [],
          recommendedEntryPoint: 'Check README.md and open good-first-issue / help-wanted issues',
          generatedBy: 'heuristic',
        };
      }),
    );

    return { recommendations, weightsUsed: weights, isDemoFallback };
  },
};
