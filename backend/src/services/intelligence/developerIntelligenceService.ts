import { getAIStatusConfig } from '../../config/aiConfig';
import { localMemoryStore } from '../../repositories/localStore';
import { profileRepository } from '../../repositories/profileRepository';
import { userRepository } from '../../repositories/userRepository';
import {
  AnalysisStage,
  DeveloperAnalysisJobStatus,
  DeveloperProfile,
  DifficultyLevel,
} from '../../types/models';
import { logger } from '../../utils/logger';
import { groqIntelligenceService } from '../ai/groqIntelligenceService';
import { githubContributionService } from '../github/githubContributionService';
import { githubProfileService } from '../github/githubProfileService';
import { githubRepositoryService } from '../github/githubRepositoryService';
import { extractSkillsFromText } from './skillExtractor';

const STAGE_ORDER: AnalysisStage[] = [
  'connecting_github',
  'fetching_profile',
  'analyzing_repositories',
  'running_groq_intelligence',
  'discovering_recommendations',
  'completed',
];

const STAGE_MESSAGES: Record<AnalysisStage, string> = {
  connecting_github: 'Connecting to your GitHub account...',
  fetching_profile: 'Fetching GitHub profile and public signals...',
  analyzing_repositories: 'Analyzing repositories, commits, and contribution history...',
  running_groq_intelligence: 'Running GroqCloud developer intelligence assessment...',
  discovering_recommendations: 'Preparing personalized repository and issue recommendations...',
  completed: 'Developer intelligence profile ready.',
  failed: 'Developer intelligence analysis failed.',
};

function updateJobStatus(
  uid: string,
  githubUsername: string,
  stage: AnalysisStage,
  message?: string,
  error?: string,
): DeveloperAnalysisJobStatus {
  const existing = localMemoryStore.analysisJobs.get(uid);
  const now = new Date().toISOString();
  const stageIdx = STAGE_ORDER.indexOf(stage);
  const stagesCompleted =
    stage === 'failed'
      ? existing?.stagesCompleted || []
      : stageIdx >= 0
        ? STAGE_ORDER.slice(0, stageIdx + (stage === 'completed' ? 1 : 0))
        : [];

  const status: DeveloperAnalysisJobStatus = {
    uid,
    githubUsername: githubUsername || existing?.githubUsername || 'github-user',
    status: stage === 'completed' ? 'completed' : stage === 'failed' ? 'failed' : 'running',
    stage,
    stageMessage: message || STAGE_MESSAGES[stage],
    stagesCompleted,
    startedAt: existing?.startedAt || now,
    completedAt: stage === 'completed' ? now : undefined,
    error,
  };
  localMemoryStore.analysisJobs.set(uid, status);
  return status;
}

function deriveHeuristicLevel(params: {
  mergedPrs: number | 'unavailable';
  totalCommitsSampled: number;
  projectComplexityCounts: { advanced: number; intermediate: number };
  externalReposCount: number;
}): DifficultyLevel {
  const merged = typeof params.mergedPrs === 'number' ? params.mergedPrs : 0;
  if (
    merged >= 5 ||
    params.externalReposCount >= 2 ||
    (params.projectComplexityCounts.advanced >= 2 && params.totalCommitsSampled >= 20)
  ) {
    return 'advanced';
  }
  if (
    merged >= 1 ||
    params.projectComplexityCounts.intermediate >= 2 ||
    params.totalCommitsSampled >= 8
  ) {
    return 'intermediate';
  }
  return 'beginner';
}

export const developerIntelligenceService = {
  async getAnalysisStatus(uid: string): Promise<DeveloperAnalysisJobStatus> {
    const active = localMemoryStore.analysisJobs.get(uid);
    if (active) {
      return active;
    }

    const existingProfile = await profileRepository.getByUid(uid);
    if (existingProfile?.profileLastAnalyzedAt) {
      return {
        uid,
        githubUsername: existingProfile.githubUsername || 'github-user',
        status: 'completed',
        stage: 'completed',
        stageMessage: 'Developer intelligence profile loaded.',
        stagesCompleted: STAGE_ORDER,
        startedAt: existingProfile.profileLastAnalyzedAt,
        completedAt: existingProfile.profileLastAnalyzedAt,
      };
    }

    return {
      uid,
      githubUsername: existingProfile?.githubUsername || '',
      status: 'idle',
      stage: 'connecting_github',
      stageMessage: 'Waiting to start developer analysis.',
      stagesCompleted: [],
    };
  },

  triggerAsyncAnalysis(uid: string, githubUsername?: string): DeveloperAnalysisJobStatus {
    const initial = updateJobStatus(uid, githubUsername || '', 'connecting_github');
    void this.analyzeDeveloperProfile({ uid, username: githubUsername }).catch((err) => {
      logger.error('Async post-auth developer analysis failed', {
        uid,
        error: err instanceof Error ? err.message : 'Unknown error',
      });
    });
    return initial;
  },

  async analyzeDeveloperProfile(params: {
    uid: string;
    username?: string;
    selfReportedSkills?: string[];
    preferredLanguages?: string[];
    experienceLevel?: DifficultyLevel;
    interests?: string[];
  }): Promise<DeveloperProfile> {
    const { uid } = params;
    let resolvedUsername = params.username?.trim() || '';

    try {
      const [userRecord, existingProfile] = await Promise.all([
        userRepository.getByUid(uid),
        profileRepository.getByUid(uid),
      ]);

      resolvedUsername =
        resolvedUsername ||
        userRecord?.githubUsername ||
        existingProfile?.githubUsername ||
        '';

      if (!resolvedUsername) {
        throw new Error(
          'No GitHub username linked to this account. Please sign in with GitHub.',
        );
      }

      updateJobStatus(uid, resolvedUsername, 'connecting_github');
      updateJobStatus(uid, resolvedUsername, 'fetching_profile');
      const ghUser = await githubProfileService.getAuthenticatedOrPublicProfile({
        uid,
        username: resolvedUsername,
      });

      updateJobStatus(uid, resolvedUsername, 'analyzing_repositories');
      const [repoAnalysis, contributionEvidence] = await Promise.all([
        githubRepositoryService.analyzeUserRepositories({
          uid,
          username: ghUser.login,
        }),
        githubContributionService.analyzeUserContributions({
          uid,
          username: ghUser.login,
        }),
      ]);

      const unavailableData = Array.from(
        new Set([
          ...repoAnalysis.unavailableNotes,
          ...contributionEvidence.unavailableNotes,
        ]),
      );

      const sortedLanguages = Object.entries(repoAnalysis.languageBytes)
        .sort((a, b) => b[1] - a[1])
        .map(([lang]) => lang);

      const combinedEvidenceText = [
        ghUser.bio || '',
        ...repoAnalysis.repositories.map(
          (r) => `${r.name} ${r.description || ''} ${r.topics.join(' ')}`,
        ),
        ...repoAnalysis.readmeExcerpts.map((r) => r.excerpt),
        ...repoAnalysis.structureSamples.map((s) => s.topPaths.join(' ')),
      ].join('\n');

      const extracted = extractSkillsFromText(combinedEvidenceText);
      const confirmedFromLangs = sortedLanguages.slice(0, 5);
      const heuristicConfirmed = Array.from(
        new Set([...confirmedFromLangs, ...extracted.allSkills.slice(0, 8)]),
      );

      const selfReportedSkills =
        params.selfReportedSkills ??
        existingProfile?.selfReportedSkills ??
        existingProfile?.declaredSkills ??
        [];
      const preferredLanguages =
        params.preferredLanguages ??
        existingProfile?.programmingLanguages ??
        sortedLanguages.slice(0, 3);
      const interests =
        params.interests ?? existingProfile?.interests ?? repoAnalysis.topTopics.slice(0, 5);

      const complexityCounts = {
        advanced: repoAnalysis.projectExperience.filter((p) => p.complexity === 'advanced').length,
        intermediate: repoAnalysis.projectExperience.filter((p) => p.complexity === 'intermediate').length,
      };
      const heuristicLevel = deriveHeuristicLevel({
        mergedPrs: contributionEvidence.pullRequestsMerged,
        totalCommitsSampled: repoAnalysis.totalCommitsSampled,
        projectComplexityCounts: complexityCounts,
        externalReposCount: contributionEvidence.externalReposContributed.length,
      });

      updateJobStatus(uid, resolvedUsername, 'running_groq_intelligence');
      const aiStatus = getAIStatusConfig();

      let developerLevel: DifficultyLevel = params.experienceLevel || heuristicLevel;
      let primaryLanguages = sortedLanguages.slice(0, 3);
      let secondaryLanguages = sortedLanguages.slice(3, 7);
      let technologies = Array.from(new Set([...repoAnalysis.topTopics, ...extracted.concepts])).slice(
        0,
        12,
      );
      let confirmedSkills = heuristicConfirmed;
      let probableSkills = extracted.allSkills
        .filter((s: string) => !confirmedSkills.includes(s))
        .slice(0, 10);
      let skillGaps: string[] = ['Automated testing coverage', 'Upstream PR workflow'];
      let recommendedDifficulty: DifficultyLevel = developerLevel;
      let overallConfidence = repoAnalysis.repositories.length > 0 ? 0.68 : 0.35;
      let aiSummary = '';

      if (aiStatus.activeProvider === 'groq' && groqIntelligenceService.isConfigured()) {
        const groqResult = await groqIntelligenceService.analyzeDeveloperProfileWithGroq({
          username: ghUser.login,
          bio: ghUser.bio ?? undefined,
          publicReposCount: ghUser.publicRepos,
          followers: ghUser.followers,
          repositories: repoAnalysis.projectExperience,
          contributionEvidence,
          selfReportedSkills,
          preferredLanguages,
          unavailableData,
        });

        developerLevel = groqResult.developerLevel;
        if (groqResult.primaryLanguages.length) primaryLanguages = groqResult.primaryLanguages;
        if (groqResult.secondaryLanguages.length) secondaryLanguages = groqResult.secondaryLanguages;
        if (groqResult.technologies.length) technologies = groqResult.technologies;
        confirmedSkills = Array.from(
          new Set([...groqResult.confirmedSkills, ...confirmedFromLangs]),
        );
        probableSkills = groqResult.probableSkills.filter(
          (s: string) => !confirmedSkills.includes(s),
        );
        skillGaps = groqResult.skillGaps;
        recommendedDifficulty = groqResult.recommendedDifficulty;
        overallConfidence = groqResult.analysisConfidence;
        aiSummary = groqResult.aiSummary;
      } else if (aiStatus.activeProvider === 'mock') {
        aiSummary = `Analyzed ${repoAnalysis.repositories.length} GitHub repositories for @${ghUser.login} in test/mock mode (GroqCloud live inference skipped).`;
        unavailableData.push('Live GroqCloud inference skipped (AI_PROVIDER=mock).');
      } else {
        aiSummary = `GitHub repository & contribution evidence collected for @${ghUser.login}, but GroqCloud (GROQ_API_KEY) is not configured for deep AI skill synthesis.`;
        unavailableData.push('GroqCloud API (GROQ_API_KEY) not configured — deep AI reasoning unavailable.');
        overallConfidence = Math.min(overallConfidence, 0.45);
      }

      const unknownSkills = selfReportedSkills.filter(
        (s: string) =>
          !confirmedSkills.some((c: string) => c.toLowerCase() === s.toLowerCase()) &&
          !probableSkills.some((p: string) => p.toLowerCase() === s.toLowerCase()),
      );

      updateJobStatus(uid, resolvedUsername, 'discovering_recommendations');
      const now = new Date().toISOString();
      const previousVersion = existingProfile?.profileVersion || 0;
      const allDetectedSkills = Array.from(new Set([...confirmedSkills, ...probableSkills]));

      const profile: DeveloperProfile = {
        uid,
        githubUsername: ghUser.login,
        developerLevel,
        primaryLanguages,
        secondaryLanguages,
        programmingLanguages: Array.from(new Set([...primaryLanguages, ...secondaryLanguages, ...preferredLanguages])),
        frameworks: extracted.frameworks,
        technologies,
        databases: extracted.databases,
        skills: allDetectedSkills,
        confirmedSkills,
        probableSkills,
        selfReportedSkills,
        unknownSkills,
        skillGaps,
        interests,
        preferredCategories: existingProfile?.preferredCategories || repoAnalysis.topTopics.slice(0, 5),
        preferredDifficulty: recommendedDifficulty,
        experienceLevel: developerLevel,
        recommendedDifficulty,
        inferredSkills: allDetectedSkills,
        declaredSkills: selfReportedSkills,
        projectExperience: repoAnalysis.projectExperience,
        contributionExperience: contributionEvidence,
        analysisConfidence: {
          overall: Number(overallConfidence.toFixed(2)),
          repositories: repoAnalysis.repositories.length > 0 ? 0.85 : 0.2,
          contributions:
            typeof contributionEvidence.pullRequestsMerged === 'number' ? 0.85 : 0.4,
        },
        evidence: [
          `Analyzed ${repoAnalysis.repositories.length} public/accessible repositories for @${ghUser.login}`,
          `Sampled ${repoAnalysis.totalCommitsSampled} recent commits across owned repositories`,
          typeof contributionEvidence.pullRequestsMerged === 'number'
            ? `Verified ${contributionEvidence.pullRequestsMerged} merged pull requests via GitHub API`
            : 'Merged pull request count unavailable from GitHub API',
          `Confirmed ${confirmedSkills.length} evidence-backed skills`,
        ],
        unavailableData,
        aiSummary,
        observedEvidence: {
          repoCount: repoAnalysis.repositories.length,
          languageBytes: repoAnalysis.languageBytes,
          topTopics: repoAnalysis.topTopics,
          analyzedRepositories: repoAnalysis.repositories.slice(0, 12).map((r) => r.fullName),
          note: unavailableData.join(' | ') || 'Public and authorized repository signals analyzed.',
        },
        profileLastAnalyzedAt: now,
        sourceDataTimestamp: now,
        profileVersion: previousVersion + 1,
        analysisStatus: 'completed',
        onboardingCompleted: true,
      };

      const saved = await profileRepository.upsert(uid, profile);
      updateJobStatus(uid, resolvedUsername, 'completed');
      return saved;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to analyze developer profile.';
      updateJobStatus(uid, resolvedUsername, 'failed', msg, msg);
      throw err;
    }
  },
};
