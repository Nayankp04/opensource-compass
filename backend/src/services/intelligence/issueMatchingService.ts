import { getAIStatusConfig } from '../../config/aiConfig';
import {
  DeveloperProfile,
  DifficultyLevel,
  GitHubIssueSummary,
  MatchWeights,
} from '../../types/models';
import { groqIntelligenceService } from '../ai/groqIntelligenceService';
import { githubApiService } from '../github/githubApiService';
import { issueService } from '../github/issueService';
import { historicalIntelligenceService } from './historicalIntelligenceService';
import { analyzeIssueRequirements } from './issueAnalyzer';
import { assessDeveloperReadiness } from './readinessAssessor';

export const DEFAULT_MATCH_WEIGHTS: MatchWeights = {
  skillCompatibility: 0.35,
  complexitySuitability: 0.2,
  interestMatch: 0.15,
  activitySuitability: 0.1,
  experienceCompatibility: 0.2,
};

function getDeveloperSkills(profile: Partial<DeveloperProfile>): string[] {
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

function difficultyDistanceScore(
  devLevel: DifficultyLevel,
  issueDiff: DifficultyLevel,
): number {
  const rank: Record<DifficultyLevel, number> = {
    beginner: 1,
    intermediate: 2,
    advanced: 3,
  };
  const diff = Math.abs(rank[devLevel] - rank[issueDiff]);
  if (diff === 0) return 1;
  if (diff === 1) return 0.6;
  return 0.25;
}

export const issueMatchingService = {
  async matchIssueForDeveloper(params: {
    owner: string;
    repo: string;
    issueNumber: number;
    profile: DeveloperProfile;
    weights?: Partial<MatchWeights>;
    includeGroqSuitability?: boolean;
    inlineIssue?: Partial<GitHubIssueSummary> & { repositoryTopics?: string[] };
  }) {
    const fullName = `${params.owner}/${params.repo}`;
    const weights: MatchWeights = {
      ...DEFAULT_MATCH_WEIGHTS,
      ...(params.weights || {}),
    };

    const [ctx, repoInfo, readme, historicalEvidence] = await Promise.all([
      issueService
        .getIssueWithContext(params.owner, params.repo, params.issueNumber)
        .catch(() => null),
      githubApiService.getRepository(params.owner, params.repo).catch(() => null),
      githubApiService.getRepositoryReadme(params.owner, params.repo).catch(() => ''),
      historicalIntelligenceService
        .analyzeRepositoryHistory(params.owner, params.repo, {
          maxClosedIssues: 6,
          maxMergedPrs: 3,
          targetIssueNumber: params.issueNumber,
        })
        .catch(() => null),
    ]);

    const issue: GitHubIssueSummary = ctx?.issue || {
      id: params.inlineIssue?.id ?? params.issueNumber,
      number: params.inlineIssue?.number ?? params.issueNumber,
      title: params.inlineIssue?.title || `Issue #${params.issueNumber}`,
      body: params.inlineIssue?.body || '',
      state: 'open',
      htmlUrl: `https://github.com/${fullName}/issues/${params.issueNumber}`,
      repositoryFullName: fullName,
      repositoryUrl: `https://github.com/${fullName}`,
      repositoryLanguage: params.inlineIssue?.repositoryLanguage,
      labels: params.inlineIssue?.labels || [],
      commentsCount: params.inlineIssue?.commentsCount ?? 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      author: { login: 'contributor', avatarUrl: '' },
    };
    const comments = ctx?.comments || [];
    const analysis = analyzeIssueRequirements({
      ...issue,
      body: comments.length
        ? `${issue.body}\n${comments.map((c) => c.body).join('\n')}`
        : issue.body,
    });

    const devSkills = getDeveloperSkills(params.profile);
    const devSkillsLower = new Set(devSkills.map((s) => s.toLowerCase()));
    const requiredSkills = Array.from(
      new Set([
        ...analysis.requiredSkills,
        ...(historicalEvidence?.recurringSkills.slice(0, 3) || []),
      ]),
    );

    const matchingSkills = requiredSkills.filter((s) =>
      devSkillsLower.has(s.toLowerCase()),
    );
    const missingSkills = requiredSkills.filter(
      (s) => !devSkillsLower.has(s.toLowerCase()),
    );

    const skillCompatibility =
      requiredSkills.length > 0 ? matchingSkills.length / requiredSkills.length : 0.7;

    const repoLang = (repoInfo?.language || issue.repositoryLanguage || '').toLowerCase();
    const devLangs = [
      ...(params.profile.primaryLanguages || []),
      ...(params.profile.secondaryLanguages || []),
      ...(params.profile.programmingLanguages || []),
    ].map((l) => l.toLowerCase());
    const languageBoost = repoLang && devLangs.includes(repoLang) ? 1 : repoLang ? 0.35 : 0.55;

    const rawLevel = params.profile.developerLevel || params.profile.experienceLevel || 'intermediate';
    const devLevel: DifficultyLevel =
      rawLevel === 'beginner' || rawLevel === 'intermediate' || rawLevel === 'advanced'
        ? rawLevel
        : 'intermediate';

    let groqSuitability = null;
    const aiStatus = getAIStatusConfig();
    if (params.includeGroqSuitability && aiStatus.activeProvider === 'groq' && groqIntelligenceService.isConfigured()) {
      groqSuitability = await groqIntelligenceService
        .estimateIssueSuitabilityWithGroq({
          issue,
          developerLevel: devLevel,
          confirmedSkills: params.profile.confirmedSkills || devSkills,
          repositoryReadme: readme,
        })
        .catch(() => null);
    }

    const effectiveDifficulty =
      groqSuitability?.estimatedDifficulty || analysis.estimatedDifficulty;

    const complexitySuitability = difficultyDistanceScore(devLevel, effectiveDifficulty);
    const activitySuitability = repoInfo
      ? Math.min(1, 0.4 + Math.min(repoInfo.stargazers_count ?? 100, 5000) / 10000)
      : 0.6;
    const interestMatch =
      (params.profile.interests || []).some((interest) =>
        `${issue.title} ${issue.body} ${((repoInfo?.topics as string[] | undefined) || []).join(' ')}`
          .toLowerCase()
          .includes(interest.toLowerCase()),
      )
        ? 1
        : 0.45;
    const experienceCompatibility = Number(((complexitySuitability + languageBoost) / 2).toFixed(2));

    const finalScore = Number(
      (
        skillCompatibility * weights.skillCompatibility +
        complexitySuitability * weights.complexitySuitability +
        interestMatch * weights.interestMatch +
        activitySuitability * weights.activitySuitability +
        experienceCompatibility * weights.experienceCompatibility
      ).toFixed(3),
    );

    const readiness = assessDeveloperReadiness({
      profile: params.profile,
      requiredSkills,
      estimatedDifficulty: effectiveDifficulty,
      repositoryFullName: fullName,
      repositoryLanguage: repoInfo?.language || issue.repositoryLanguage,
      hasTestExpectation:
        requiredSkills.some((s) => s.toLowerCase() === 'testing') ||
        Boolean(historicalEvidence?.resolutionPatterns.some((p) => p.toLowerCase().includes('test'))),
    });

    const labelCaution =
      issue.labels.some((l) => l.toLowerCase().includes('good first issue')) &&
      effectiveDifficulty !== 'beginner'
        ? 'Issue carries a "good first issue" label, but code/scope analysis indicates higher complexity.'
        : undefined;

    return {
      issue,
      repositoryFullName: fullName,
      matchScore: finalScore,
      breakdown: {
        skillCompatibility: Number(skillCompatibility.toFixed(2)),
        complexitySuitability: Number(complexitySuitability.toFixed(2)),
        interestMatch: Number(interestMatch.toFixed(2)),
        activitySuitability: Number(activitySuitability.toFixed(2)),
        experienceCompatibility,
      },
      weightsUsed: weights,
      matchingSkills,
      missingSkills,
      estimatedDifficulty: effectiveDifficulty,
      readiness,
      groqSuitability,
      labelCaution,
      historicalEvidence,
    };
  },
};
