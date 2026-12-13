import { getAIStatusConfig } from '../../config/aiConfig';
import {
  DeveloperProfile,
  DifficultyLevel,
  GitHubIssueSummary,
  MatchWeights,
} from '../../types/models';
import { groqIntelligenceService } from '../ai/groqIntelligenceService';
import { githubApiService } from '../github/githubApiService';
import { DEMO_ISSUES, mapGitHubIssue } from '../github/issueService';
import { filterEnglishIssues } from '../../utils/englishFilter';
import { analyzeIssueRequirements } from './issueAnalyzer';
import { DEFAULT_MATCH_WEIGHTS } from './issueMatchingService';
import { assessDeveloperReadiness } from './readinessAssessor';

export interface DiscoveredIssueRecommendation {
  issue: GitHubIssueSummary;
  matchScore: number;
  breakdown: {
    skillCompatibility: number;
    complexitySuitability: number;
    interestMatch: number;
    activitySuitability: number;
    experienceCompatibility: number;
  };
  requiredSkills: string[];
  estimatedDifficulty: DifficultyLevel;
  estimatedEffort: string;
  matchingSkills: string[];
  missingSkills: string[];
  readiness: ReturnType<typeof assessDeveloperReadiness>;
  explanation: string;
  recommendation: string;
  supportingEvidence: string[];
  labelCaution?: string;
}

export const issueDiscoveryService = {
  async discoverForDeveloper(params: {
    profile: DeveloperProfile;
    repositoryFullName?: string;
    language?: string;
    query?: string;
    limit?: number;
    weights?: Partial<MatchWeights>;
  }): Promise<{
    issues: DiscoveredIssueRecommendation[];
    weightsUsed: MatchWeights;
    isDemoFallback: boolean;
  }> {
    const weights: MatchWeights = {
      ...DEFAULT_MATCH_WEIGHTS,
      ...(params.weights || {}),
    };
    const limit = Math.min(Math.max(params.limit || 10, 1), 20);
    const devSkills = Array.from(
      new Set([
        ...(params.profile.confirmedSkills || []),
        ...(params.profile.probableSkills || []),
        ...(params.profile.inferredSkills || []),
        ...(params.profile.declaredSkills || []),
        ...(params.profile.skills || []),
      ]),
    );
    const devSkillsLower = new Set(devSkills.map((s) => s.toLowerCase()));
    const devLang =
      params.language ||
      params.profile.primaryLanguages?.[0] ||
      params.profile.programmingLanguages?.[0];

    let rawItems: GitHubIssueSummary[] = [];
    let isDemoFallback = false;

    try {
      if (params.repositoryFullName && params.repositoryFullName.includes('/')) {
        const [owner, repo] = params.repositoryFullName.split('/');
        const list = await githubApiService.getRepositoryIssues(owner, repo, {
          state: 'open',
          perPage: Math.min(40, Math.max(limit * 3, 20)),
        });
        rawItems = filterEnglishIssues(
          list
            .filter((i) => !i.pull_request && i.state === 'open')
            .map((i) => mapGitHubIssue(i, params.repositoryFullName)),
        );
      } else {
        const candidateQueries = [
          [
            'no:assignee',
            params.query?.trim() || '',
            devLang ? `language:${devLang}` : '',
            params.profile.developerLevel === 'beginner' ? 'label:"good first issue"' : '',
          ]
            .filter(Boolean)
            .join(' '),
          [
            'no:assignee',
            devLang ? `language:${devLang}` : '',
            'label:"good first issue"',
          ]
            .filter(Boolean)
            .join(' '),
          ['no:assignee', devLang ? `language:${devLang}` : ''].filter(Boolean).join(' '),
          'label:"good first issue" no:assignee',
        ].filter((q, idx, arr) => Boolean(q) && arr.indexOf(q) === idx);

        const seenIds = new Set<number>();
        for (const q of candidateQueries) {
          const searchRes = await githubApiService.searchIssues(
            q,
            1,
            Math.min(40, Math.max(limit * 3, 25)),
          );
          const mapped = filterEnglishIssues(
            (searchRes.items || [])
              .filter((i) => !i.pull_request)
              .map((i) => {
                const item = mapGitHubIssue(i);
                if (devLang && !item.repositoryLanguage && q.includes(`language:${devLang}`)) {
                  item.repositoryLanguage = devLang;
                }
                return item;
              }),
          );
          for (const item of mapped) {
            if (!seenIds.has(item.id)) {
              seenIds.add(item.id);
              rawItems.push(item);
            }
          }
          if (rawItems.length >= Math.max(limit, 8)) {
            break;
          }
        }
      }
    } catch {
      rawItems = DEMO_ISSUES;
      isDemoFallback = true;
    }

    if (rawItems.length === 0) {
      rawItems = DEMO_ISSUES;
      isDemoFallback = true;
    }

    const rawLevel = params.profile.developerLevel || params.profile.experienceLevel || 'intermediate';
    const devLevel: DifficultyLevel =
      rawLevel === 'beginner' || rawLevel === 'intermediate' || rawLevel === 'advanced'
        ? rawLevel
        : 'intermediate';
    const rank: Record<DifficultyLevel, number> = { beginner: 1, intermediate: 2, advanced: 3 };
    const devInterests = params.profile.interests || [];

    const ranked = rawItems
      .map((issue) => {
        const analysis = analyzeIssueRequirements(issue);
        const matchingSkills = analysis.requiredSkills.filter((s) =>
          devSkillsLower.has(s.toLowerCase()),
        );
        const missingSkills = analysis.requiredSkills.filter(
          (s) => !devSkillsLower.has(s.toLowerCase()),
        );

        const skillCompatibility = analysis.requiredSkills.length
          ? matchingSkills.length / analysis.requiredSkills.length
          : 0.65;
        const diff = Math.abs(rank[devLevel] - rank[analysis.estimatedDifficulty]);
        const complexitySuitability = diff === 0 ? 1 : diff === 1 ? 0.6 : 0.25;
        const corpus = `${issue.title} ${issue.body} ${issue.labels.join(' ')}`.toLowerCase();
        const interestMatch = devInterests.some((i) => corpus.includes(i.toLowerCase())) ? 0.9 : 0.55;
        const daysSinceUpdate = Math.max(
          0,
          (Date.now() - new Date(issue.updatedAt).getTime()) / 86400000,
        );
        const activitySuitability = daysSinceUpdate <= 14 ? 0.9 : daysSinceUpdate <= 60 ? 0.7 : 0.45;
        const languageFit =
          devLang &&
          issue.repositoryLanguage &&
          devLang.toLowerCase() === issue.repositoryLanguage.toLowerCase()
            ? 1
            : 0.55;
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
          profile: params.profile,
          requiredSkills: analysis.requiredSkills,
          estimatedDifficulty: analysis.estimatedDifficulty,
          repositoryFullName: issue.repositoryFullName,
          repositoryLanguage: issue.repositoryLanguage,
          hasTestExpectation: analysis.requiredSkills.some((s) => s.toLowerCase() === 'testing'),
        });

        const labelCaution =
          issue.labels.some((l) => l.toLowerCase().includes('good first issue')) &&
          analysis.estimatedDifficulty !== 'beginner'
            ? 'Marked "good first issue" on GitHub, though technical scope appears closer to intermediate/advanced.'
            : undefined;

        const explanation = `${readiness.status} (${readiness.readinessScore}/100) — ${
          matchingSkills.length
            ? `matches ${matchingSkills.join(', ')}`
            : 'matches your profile scope'
        }; estimated ${analysis.estimatedDifficulty} complexity (${analysis.estimatedEffort}).`;

        const overallPct = Math.round(matchScore * 100);
        const recommendation =
          overallPct >= 75 && readiness.status === 'Ready Now'
            ? 'Strong fit & Ready Now: closely aligned with your verified stack and level.'
            : overallPct >= 55
              ? 'Solid match: good overlap with your skills; review preparation steps before coding.'
              : 'Guided stretch issue: opportunity to build new skills with AI assistance.';

        const supportingEvidence = [
          `Labels: ${issue.labels.length ? issue.labels.join(', ') : 'none'}.`,
          `Complexity signals: ${analysis.signals.join('; ') || 'baseline estimate'}.`,
          `Repository language: ${issue.repositoryLanguage || devLang || 'detected from issue'}.`,
        ];

        return {
          issue,
          matchScore,
          breakdown: {
            skillCompatibility: Math.round(skillCompatibility * 100),
            complexitySuitability: Math.round(complexitySuitability * 100),
            interestMatch: Math.round(interestMatch * 100),
            activitySuitability: Math.round(activitySuitability * 100),
            experienceCompatibility: Math.round(experienceCompatibility * 100),
          },
          requiredSkills: analysis.requiredSkills,
          estimatedDifficulty: analysis.estimatedDifficulty,
          estimatedEffort: analysis.estimatedEffort,
          matchingSkills,
          missingSkills,
          readiness,
          explanation,
          recommendation,
          supportingEvidence,
          labelCaution,
        };
      })
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, limit);

    const aiStatus = getAIStatusConfig();
    if (aiStatus.activeProvider === 'groq' && groqIntelligenceService.isConfigured() && ranked.length > 0) {
      await Promise.all(
        ranked.slice(0, 2).map(async (item) => {
          try {
            const suit = await groqIntelligenceService.estimateIssueSuitabilityWithGroq({
              issue: item.issue,
              developerLevel: devLevel,
              confirmedSkills: params.profile.confirmedSkills || devSkills,
            });
            item.explanation = suit.reasoning;
            if (suit.preparationSteps.length > 0) {
              item.supportingEvidence = [
                ...suit.preparationSteps.slice(0, 2),
                ...item.supportingEvidence,
              ].slice(0, 4);
            }
          } catch {
            // Keep deterministic explanation cleanly on Groq transient failure
          }
        }),
      );
    }

    return { issues: ranked, weightsUsed: weights, isDemoFallback };
  },
};
