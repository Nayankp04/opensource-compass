import fs from 'fs';
import path from 'path';
import {
  DeveloperProfile,
  DifficultyLevel,
  GitHubIssueSummary,
  GitHubRepositorySummary,
  HistoricalIssueEvidence,
  IssueMatchBreakdown,
  MatchWeights,
} from '../../types/models';
import { makeRepositoryId } from '../rag/repositoryIndexer';
import { vectorStoreProvider } from '../rag/vectorStoreProvider';
import { analyzeIssueRequirements } from './issueAnalyzer';
import { assessDeveloperReadiness } from './readinessAssessor';
import { extractSkillsFromText, normalizeSkillName } from './skillExtractor';

export const FALLBACK_DEFAULT_WEIGHTS: MatchWeights = {
  skillCompatibility: 0.35,
  complexitySuitability: 0.25,
  interestMatch: 0.2,
  activitySuitability: 0.1,
  experienceCompatibility: 0.1,
};

function loadTrainedMatchWeights(): MatchWeights {
  try {
    const modelPath = path.resolve(
      __dirname,
      '../../../data/training/trained-ranker-model.json',
    );
    if (!fs.existsSync(modelPath)) return FALLBACK_DEFAULT_WEIGHTS;
    const parsed = JSON.parse(fs.readFileSync(modelPath, 'utf-8')) as {
      trainedWeights?: Partial<MatchWeights>;
    };
    if (!parsed?.trainedWeights) return FALLBACK_DEFAULT_WEIGHTS;
    return {
      skillCompatibility:
        parsed.trainedWeights.skillCompatibility ?? FALLBACK_DEFAULT_WEIGHTS.skillCompatibility,
      complexitySuitability:
        parsed.trainedWeights.complexitySuitability ?? FALLBACK_DEFAULT_WEIGHTS.complexitySuitability,
      interestMatch: parsed.trainedWeights.interestMatch ?? FALLBACK_DEFAULT_WEIGHTS.interestMatch,
      activitySuitability:
        parsed.trainedWeights.activitySuitability ?? FALLBACK_DEFAULT_WEIGHTS.activitySuitability,
      experienceCompatibility:
        parsed.trainedWeights.experienceCompatibility ??
        FALLBACK_DEFAULT_WEIGHTS.experienceCompatibility,
    };
  } catch {
    return FALLBACK_DEFAULT_WEIGHTS;
  }
}

export const DEFAULT_MATCH_WEIGHTS: MatchWeights = loadTrainedMatchWeights();

export function normalizeWeights(w?: Partial<MatchWeights>): MatchWeights {
  const merged: MatchWeights = {
    skillCompatibility: w?.skillCompatibility ?? DEFAULT_MATCH_WEIGHTS.skillCompatibility,
    complexitySuitability: w?.complexitySuitability ?? DEFAULT_MATCH_WEIGHTS.complexitySuitability,
    interestMatch: w?.interestMatch ?? DEFAULT_MATCH_WEIGHTS.interestMatch,
    activitySuitability: w?.activitySuitability ?? DEFAULT_MATCH_WEIGHTS.activitySuitability,
    experienceCompatibility: w?.experienceCompatibility ?? DEFAULT_MATCH_WEIGHTS.experienceCompatibility,
  };
  const sum =
    merged.skillCompatibility +
    merged.complexitySuitability +
    merged.interestMatch +
    merged.activitySuitability +
    merged.experienceCompatibility;

  if (sum <= 0) return DEFAULT_MATCH_WEIGHTS;
  return {
    skillCompatibility: Number((merged.skillCompatibility / sum).toFixed(4)),
    complexitySuitability: Number((merged.complexitySuitability / sum).toFixed(4)),
    interestMatch: Number((merged.interestMatch / sum).toFixed(4)),
    activitySuitability: Number((merged.activitySuitability / sum).toFixed(4)),
    experienceCompatibility: Number((merged.experienceCompatibility / sum).toFixed(4)),
  };
}

function difficultyRank(level: DifficultyLevel): number {
  if (level === 'beginner') return 1;
  if (level === 'intermediate') return 2;
  return 3;
}

export function getCombinedDeveloperSkills(profile?: Partial<DeveloperProfile> | null): string[] {
  if (!profile) return [];
  const all = [
    ...(profile.programmingLanguages || []),
    ...(profile.frameworks || []),
    ...(profile.databases || []),
    ...(profile.skills || []),
    ...(profile.declaredSkills || []),
    ...(profile.inferredSkills || []),
  ];
  return Array.from(new Set(all.map(normalizeSkillName).filter(Boolean)));
}

function extractCandidateFileRefs(text: string): string[] {
  const matches = text.match(/(?:[a-zA-Z0-9_-]+\/)+[a-zA-Z0-9_.-]+\.[a-zA-Z0-9]+/g) || [];
  return Array.from(new Set(matches));
}

function tokenizeGoals(goals: string[]): string[] {
  return goals
    .flatMap((g) => g.toLowerCase().split(/[^a-z0-9]+/))
    .filter((w) => w.length >= 4 && !['with', 'that', 'this', 'from', 'your', 'learn', 'master', 'improve'].includes(w));
}

export const recommendationEngine = {
  scoreIssue(
    issue: GitHubIssueSummary,
    profile?: Partial<DeveloperProfile> | null,
    customWeights?: Partial<MatchWeights>,
    historicalEvidence?: HistoricalIssueEvidence | null,
    options: { previouslyContributedRepos?: string[]; discussionText?: string } = {},
  ): IssueMatchBreakdown {
    const weights = normalizeWeights(customWeights);
    const devSkills = getCombinedDeveloperSkills(profile);
    const devSkillLower = new Set(devSkills.map((s) => s.toLowerCase()));

    const analysis = analyzeIssueRequirements({
      ...issue,
      body: options.discussionText ? `${issue.body}\n${options.discussionText}` : issue.body,
    });
    const combinedRequiredSkills = historicalEvidence?.evidenceAvailable
      ? Array.from(
          new Set([...analysis.requiredSkills, ...historicalEvidence.recurringSkills.slice(0, 3)]),
        )
      : analysis.requiredSkills;

    const matchingSkills = combinedRequiredSkills.filter((req) =>
      devSkillLower.has(req.toLowerCase()),
    );
    const missingSkills = combinedRequiredSkills.filter(
      (req) => !devSkillLower.has(req.toLowerCase()),
    );

    // 1. Skill compatibility (0..100)
    const skillCompatibility =
      combinedRequiredSkills.length > 0
        ? Math.round((matchingSkills.length / combinedRequiredSkills.length) * 100)
        : 50;

    // 2. Complexity suitability (0..100)
    const preferredDiff: DifficultyLevel =
      profile?.preferredDifficulty || profile?.experienceLevel || 'intermediate';
    const diffGap = Math.abs(
      difficultyRank(analysis.estimatedDifficulty) - difficultyRank(preferredDiff),
    );
    const complexitySuitability = diffGap === 0 ? 100 : diffGap === 1 ? 65 : 25;

    // 3. Interest & Learning Goal match (0..100)
    const devInterests = (profile?.interests || []).concat(profile?.preferredCategories || []);
    const goalTokens = tokenizeGoals(profile?.learningGoals || []);
    const issueCorpus = `${issue.title} ${issue.body} ${issue.labels.join(' ')} ${(issue.repositoryTopics || []).join(' ')}`.toLowerCase();
    let interestMatch = 50;
    if (devInterests.length > 0 || goalTokens.length > 0) {
      const interestHits = devInterests.filter((interest) =>
        issueCorpus.includes(interest.toLowerCase()),
      ).length;
      const goalHits = goalTokens.filter((tok) => issueCorpus.includes(tok)).length;
      const denom = Math.max(1, Math.min(devInterests.length, 4) + (goalTokens.length > 0 ? 2 : 0));
      interestMatch = Math.min(
        100,
        Math.round(35 + ((interestHits + Math.min(2, goalHits)) / denom) * 65),
      );
    }

    // 4. Activity suitability (0..100)
    const daysSinceUpdate = Math.max(
      0,
      (Date.now() - new Date(issue.updatedAt).getTime()) / 86400000,
    );
    const recencyScore =
      daysSinceUpdate <= 7 ? 95 : daysSinceUpdate <= 30 ? 80 : daysSinceUpdate <= 90 ? 60 : 35;
    const discussionScore = issue.commentsCount <= 6 ? 90 : issue.commentsCount <= 15 ? 70 : 50;
    const activitySuitability = Math.round(0.6 * recencyScore + 0.4 * discussionScore);

    // 5. Experience & Language compatibility (0..100)
    const devExp = profile?.experienceLevel || 'intermediate';
    const expGap = difficultyRank(analysis.estimatedDifficulty) - difficultyRank(devExp);
    const normalizedPrimary = normalizeSkillName(
      profile?.primaryLanguages?.[0] || profile?.programmingLanguages?.[0] || '',
    ).toLowerCase();
    const primaryLangLower = normalizedPrimary;
    const devLangsLower = new Set(
      [
        ...(profile?.primaryLanguages || []),
        ...(profile?.secondaryLanguages || []),
        ...(profile?.programmingLanguages || []),
      ]
        .map(normalizeSkillName)
        .map((l) => l.toLowerCase()),
    );
    const issueRepoLang = normalizeSkillName(issue.repositoryLanguage || '').toLowerCase();
    const isPrimaryLang = Boolean(issueRepoLang && primaryLangLower && issueRepoLang === primaryLangLower);
    const langAligned =
      !issueRepoLang || devLangsLower.size === 0 || devLangsLower.has(issueRepoLang);
    const baseExpScore = expGap <= 0 ? 95 : expGap === 1 ? 60 : 25;
    const experienceCompatibility = isPrimaryLang
      ? Math.min(100, baseExpScore + 10)
      : langAligned
        ? baseExpScore
        : Math.max(5, baseExpScore - 60);

    let overallScore = Math.round(
      weights.skillCompatibility * skillCompatibility +
        weights.complexitySuitability * complexitySuitability +
        weights.interestMatch * interestMatch +
        weights.activitySuitability * activitySuitability +
        weights.experienceCompatibility * experienceCompatibility,
    );

    const lowerLabels = issue.labels.map((l) => l.toLowerCase());
    const isClosedOrDuplicate =
      issue.state === 'closed' ||
      lowerLabels.some((l) => l === 'duplicate' || l === 'wontfix' || l === 'invalid') ||
      /^\s*\[duplicate\]/i.test(issue.title);
    const isInsufficientSpec =
      issue.body.trim().length > 0 &&
      issue.body.trim().length < 40 &&
      !/[`/.]/.test(issue.body);

    // Reward strong primary-language & multi-skill overlap when experience/skill alignment is viable
    if (!isClosedOrDuplicate && !isInsufficientSpec && profile && expGap < 2) {
      if (isPrimaryLang && matchingSkills.length > 0) {
        overallScore += 9;
      } else if (issueRepoLang && devLangsLower.size > 0 && !langAligned) {
        overallScore -= 16;
      }
      if (matchingSkills.length >= 2) {
        overallScore += Math.min(6, (matchingSkills.length - 1) * 3);
      }
    } else if (issueRepoLang && devLangsLower.size > 0 && !langAligned) {
      overallScore -= 16;
    }

    // Closed, duplicate, unactionable, or extreme stretch issues must not be recommended highly
    if (isClosedOrDuplicate) {
      overallScore = Math.min(overallScore, 18);
    } else if (isInsufficientSpec) {
      overallScore = Math.min(overallScore, 35);
    } else if (expGap >= 2) {
      overallScore = Math.min(overallScore, 52);
    } else if (
      profile &&
      matchingSkills.length === 0 &&
      combinedRequiredSkills.length > 0 &&
      expGap >= 1
    ) {
      overallScore = Math.min(overallScore, 42);
    }

    const readiness = assessDeveloperReadiness({
      profile,
      requiredSkills: combinedRequiredSkills,
      estimatedDifficulty: analysis.estimatedDifficulty,
      repositoryFullName: issue.repositoryFullName,
      repositoryLanguage: issue.repositoryLanguage,
      previouslyContributedRepos: options.previouslyContributedRepos,
      hasTestExpectation:
        combinedRequiredSkills.some((s) => s.toLowerCase() === 'testing') ||
        Boolean(
          historicalEvidence?.resolutionPatterns.some((p) => p.toLowerCase().includes('test')),
        ),
    });

    // Verify file references against indexed repository tree when available
    let unverifiedFileRefs: string[] = [];
    if (issue.repositoryFullName.includes('/')) {
      const [owner, repo] = issue.repositoryFullName.split('/');
      const repoId = makeRepositoryId(owner, repo);
      const indexedChunks = vectorStoreProvider.getChunks(repoId);
      if (indexedChunks.length > 0) {
        const knownPaths = new Set(indexedChunks.map((c) => c.filePath.toLowerCase()));
        const mentioned = extractCandidateFileRefs(`${issue.title} ${issue.body}`);
        unverifiedFileRefs = mentioned.filter((p) => !knownPaths.has(p.toLowerCase()));
      }
    }

    const labelCaution =
      analysis.hasMisleadingGoodFirstIssueLabel ||
      (lowerLabels.some((l) => l.includes('good first issue')) &&
        analysis.estimatedDifficulty !== 'beginner')
        ? 'Misleading "good first issue" label: technical scope indicates higher complexity.'
        : undefined;

    const supportingEvidence: string[] = [
      `Issue #${issue.number} labels: ${issue.labels.length > 0 ? issue.labels.join(', ') : 'none'}.`,
      `Complexity indicators: ${analysis.signals.length > 0 ? analysis.signals.join('; ') : 'baseline heuristic estimate'}.`,
      `Repository language: ${issue.repositoryLanguage || 'unspecified in issue search payload'}.`,
    ];
    if (isClosedOrDuplicate) {
      supportingEvidence.push(
        'Excluded from active recommendations because issue is closed, duplicate, or wontfix.',
      );
    }
    if (isInsufficientSpec) {
      supportingEvidence.push(
        'Issue description lacks actionable technical specification; ask maintainer for reproduction steps before starting.',
      );
    }
    if (labelCaution) {
      supportingEvidence.push(labelCaution);
    }
    if (unverifiedFileRefs.length > 0) {
      supportingEvidence.push(
        `Unverified file reference(s) not found in repository tree: ${unverifiedFileRefs.join(', ')}.`,
      );
    }
    if (readiness.missingEvidenceNote) {
      supportingEvidence.push(readiness.missingEvidenceNote);
    }
    if (historicalEvidence?.evidenceAvailable) {
      supportingEvidence.push(
        `Historical evidence from ${historicalEvidence.closedIssuesAnalyzed} closed issues, ${historicalEvidence.issueDiscussionsAnalyzed} discussion comments & ${historicalEvidence.mergedPullRequestsAnalyzed} merged PRs.`,
      );
      if (historicalEvidence.recurringModifiedPaths.length > 0) {
        supportingEvidence.push(
          `Frequently modified paths in merged PRs: ${historicalEvidence.recurringModifiedPaths.slice(0, 3).join(', ')}.`,
        );
      }
    } else if (historicalEvidence) {
      supportingEvidence.push(
        `Historical evidence unavailable: ${historicalEvidence.missingEvidence[0] || 'no recent closed issues or merged PRs found.'}`,
      );
    } else {
      supportingEvidence.push(
        'Historical closed-issue/PR evidence was not fetched for list view (open Match Breakdown or AI Contribution Guide to inspect historical PR patterns).',
      );
    }

    const explanationParts: string[] = [];
    if (isClosedOrDuplicate) {
      explanationParts.push(
        'Issue is closed, duplicate, or marked wontfix and should not be worked on as a new task.',
      );
    } else if (matchingSkills.length > 0) {
      explanationParts.push(
        `Matches ${matchingSkills.length} of ${combinedRequiredSkills.length} required skills (${matchingSkills.join(', ')}).`,
      );
    } else {
      explanationParts.push(
        'Requires skills outside your currently listed stack — useful only as a guided stretch task.',
      );
    }
    explanationParts.push(
      `Estimated ${analysis.estimatedDifficulty} complexity (${analysis.estimatedEffort}). Readiness: ${readiness.status} (${readiness.readinessScore}/100).`,
    );
    if (missingSkills.length > 0) {
      explanationParts.push(`Missing/growth skills: ${missingSkills.join(', ')}.`);
    }

    let recommendation = 'Good learning opportunity if you want to explore a new domain.';
    if (isClosedOrDuplicate) {
      recommendation = 'Not recommended: issue is closed, duplicate, or marked wontfix.';
    } else if (isInsufficientSpec) {
      recommendation = 'Needs clarification: issue description is too vague to recommend safely.';
    } else if (matchingSkills.length === 0 && combinedRequiredSkills.length > 0 && expGap >= 1) {
      recommendation = 'Not recommended yet: zero matching skills and complexity exceeds current level.';
    } else if (overallScore >= 78 && readiness.status === 'Ready Now') {
      recommendation =
        'Strong fit & Ready Now: your skills, readiness, and complexity preferences align closely.';
    } else if (overallScore >= 58) {
      recommendation =
        'Solid match: core skills overlap; follow readiness preparation suggestions before coding.';
    }

    return {
      overallScore: Math.max(0, Math.min(100, overallScore)),
      weights,
      components: {
        skillCompatibility,
        complexitySuitability,
        interestMatch,
        activitySuitability,
        experienceCompatibility,
      },
      matchingSkills,
      missingSkills,
      requiredSkills: combinedRequiredSkills,
      estimatedDifficulty: analysis.estimatedDifficulty,
      estimatedEffort: analysis.estimatedEffort,
      readiness,
      supportingEvidence,
      explanation: explanationParts.join(' '),
      recommendation,
      disclaimer:
        'Heuristic suitability & readiness score for discovery only — not a scientifically validated prediction.',
      ...(labelCaution ? { labelCaution } : {}),
      ...(unverifiedFileRefs.length > 0 ? { unverifiedFileRefs } : {}),
    };
  },

  scoreRepository(
    repo: GitHubRepositorySummary,
    profile?: Partial<DeveloperProfile> | null,
  ): GitHubRepositorySummary {
    const devSkills = getCombinedDeveloperSkills(profile);
    const devSkillLower = new Set(devSkills.map((s) => s.toLowerCase()));
    const devLangsLower = new Set(
      [
        ...(profile?.primaryLanguages || []),
        ...(profile?.secondaryLanguages || []),
        ...(profile?.programmingLanguages || []),
      ]
        .map(normalizeSkillName)
        .map((l) => l.toLowerCase()),
    );
    const devInterests = (profile?.interests || []).concat(profile?.preferredCategories || []);
    const goalTokens = tokenizeGoals(profile?.learningGoals || []);

    const corpus = `${repo.name} ${repo.description || ''} ${repo.language || ''} ${repo.topics.join(' ')}`;
    const extracted = extractSkillsFromText(corpus);
    const repoSkills = Array.from(
      new Set([...(repo.language ? [normalizeSkillName(repo.language)] : []), ...extracted.allSkills]),
    );

    const matchingSkills = repoSkills.filter((s) => devSkillLower.has(s.toLowerCase()));
    const missingSkills = repoSkills.filter((s) => !devSkillLower.has(s.toLowerCase()));
    const skillRatio = repoSkills.length > 0 ? matchingSkills.length / repoSkills.length : 0.4;

    const primaryLangLower = normalizeSkillName(
      profile?.primaryLanguages?.[0] || profile?.programmingLanguages?.[0] || '',
    ).toLowerCase();
    const repoLangLower = normalizeSkillName(repo.language || '').toLowerCase();
    const primaryLangMatch = repoLangLower
      ? repoLangLower === primaryLangLower
        ? 1
        : devLangsLower.has(repoLangLower)
          ? 0.8
          : devSkillLower.has(repoLangLower)
            ? 0.35
            : 0.05
      : 0.4;

    const corpusLower = corpus.toLowerCase();
    const interestHits = devInterests.filter((i) => corpusLower.includes(i.toLowerCase())).length;
    const goalHits = goalTokens.filter((t) => corpusLower.includes(t)).length;
    const interestScore =
      devInterests.length > 0 || goalTokens.length > 0
        ? Math.min(1, (interestHits + Math.min(2, goalHits)) / 3)
        : 0.5;

    const daysSincePush = Math.max(
      0,
      (Date.now() - new Date(repo.pushedAt).getTime()) / 86400000,
    );
    const activityScore = daysSincePush <= 14 ? 1 : daysSincePush <= 60 ? 0.75 : 0.45;

    const matchScore = Math.max(
      15,
      Math.min(
        99,
        Math.round(
          (0.35 * primaryLangMatch + 0.3 * skillRatio + 0.2 * interestScore + 0.15 * activityScore) *
            100,
        ),
      ),
    );

    const estimatedComplexity: DifficultyLevel =
      repo.stargazersCount > 15000 || repo.openIssuesCount > 400
        ? 'advanced'
        : repo.stargazersCount > 1500
          ? 'intermediate'
          : 'beginner';

    const readiness = assessDeveloperReadiness({
      profile,
      requiredSkills: repoSkills.length > 0 ? repoSkills : ['Git'],
      estimatedDifficulty: estimatedComplexity,
      repositoryFullName: repo.fullName,
      repositoryLanguage: repo.language,
    });

    const supportingEvidence: string[] = [
      `Primary language: ${repo.language || 'Unknown'}; topics: ${repo.topics.slice(0, 5).join(', ') || 'none listed'}.`,
      `Recent repository push ${Math.round(daysSincePush)} day(s) ago; ${repo.openIssuesCount} open issues.`,
    ];
    if (matchingSkills.length > 0) {
      supportingEvidence.push(`Matched developer skills: ${matchingSkills.join(', ')}.`);
    }
    if (missingSkills.length > 0) {
      supportingEvidence.push(`Unmatched repository stack skills: ${missingSkills.join(', ')}.`);
    }

    const explanation =
      matchingSkills.length > 0
        ? `Matches ${matchingSkills.length}/${repoSkills.length || 1} detected repository technologies (${matchingSkills.join(', ')}). Readiness: ${readiness.status}.`
        : `Low direct skill overlap; recommended for exploring ${repo.language || 'new'} technologies.`;

    return {
      ...repo,
      matchScore,
      matchingSkills,
      recommendationDetails: {
        overallScore: matchScore,
        matchingSkills,
        missingSkills,
        estimatedComplexity,
        readiness,
        supportingEvidence,
        explanation,
        disclaimer:
          'Heuristic repository compatibility estimate based on public GitHub metadata.',
      },
    };
  },
};
