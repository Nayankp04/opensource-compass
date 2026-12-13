import {
  DeveloperProfile,
  DeveloperReadinessAssessment,
  DifficultyLevel,
  ReadinessStatus,
} from '../../types/models';
import { makeRepositoryId } from '../rag/repositoryIndexer';
import { vectorStoreProvider } from '../rag/vectorStoreProvider';
import { normalizeSkillName } from './skillExtractor';

function levelToNum(level: DifficultyLevel): number {
  if (level === 'beginner') return 1;
  if (level === 'intermediate') return 2;
  return 3;
}

export function assessDeveloperReadiness(params: {
  profile?: Partial<DeveloperProfile> | null;
  requiredSkills: string[];
  estimatedDifficulty: DifficultyLevel;
  repositoryFullName: string;
  repositoryLanguage?: string | null;
  hasTestExpectation?: boolean;
  previouslyContributedRepos?: string[];
}): DeveloperReadinessAssessment {
  const { profile, requiredSkills, estimatedDifficulty, repositoryFullName, repositoryLanguage } =
    params;

  const devSkills = new Set(
    [
      ...(profile?.programmingLanguages || []),
      ...(profile?.frameworks || []),
      ...(profile?.databases || []),
      ...(profile?.skills || []),
      ...(profile?.declaredSkills || []),
      ...(profile?.inferredSkills || []),
    ]
      .map(normalizeSkillName)
      .map((s) => s.toLowerCase()),
  );

  const missingEvidenceNotes: string[] = [];
  const isSparseProfile =
    Boolean(profile) &&
    (profile?.programmingLanguages?.length || 0) === 0 &&
    devSkills.size <= 1;

  if (!profile) {
    missingEvidenceNotes.push(
      'Developer profile not loaded; readiness computed without personalized profile data.',
    );
  } else if (devSkills.size === 0 || isSparseProfile) {
    missingEvidenceNotes.push(
      'Incomplete developer profile: missing or sparse programming languages and verified skills.',
    );
  }

  // Detect contradictory developer profiles (self-declared level vs contribution history / difficulty)
  let hasProfileContradiction = false;
  const mergedPrs = profile?.contributionExperience?.pullRequestsMerged;
  if (profile) {
    if (
      profile.experienceLevel === 'advanced' &&
      typeof mergedPrs === 'number' &&
      mergedPrs === 0 &&
      devSkills.size <= 2
    ) {
      hasProfileContradiction = true;
      missingEvidenceNotes.push(
        'Contradictory profile signals detected: self-declared advanced level with 0 merged PRs and minimal observed skills.',
      );
    } else if (
      profile.experienceLevel === 'beginner' &&
      ((typeof mergedPrs === 'number' && mergedPrs >= 15) ||
        profile.preferredDifficulty === 'advanced')
    ) {
      hasProfileContradiction = true;
      missingEvidenceNotes.push(
        'Contradictory profile signals detected: self-declared beginner level conflicts with extensive merged PR history or advanced difficulty preference.',
      );
    }
  }

  // Check indexed repository documentation completeness when repo is indexed
  let missingRepoDocs = false;
  if (repositoryFullName.includes('/')) {
    const [owner, repo] = repositoryFullName.split('/');
    const repoId = makeRepositoryId(owner, repo);
    const repoChunks = vectorStoreProvider.getChunks(repoId);
    if (repoChunks.length > 0) {
      const hasDocsOrReadme = repoChunks.some((c) =>
        /readme\.md|docs\/|contributing\.md/i.test(c.filePath),
      );
      if (!hasDocsOrReadme) {
        missingRepoDocs = true;
        missingEvidenceNotes.push(
          `Repository documentation (README/docs) is missing in indexed tree for ${repositoryFullName}.`,
        );
      }
    }
  }

  // 1. Technical skill readiness
  const matchedCount = requiredSkills.filter((s) => devSkills.has(s.toLowerCase())).length;
  const technicalSkillReadiness =
    requiredSkills.length > 0
      ? Math.round((matchedCount / requiredSkills.length) * 100)
      : devSkills.size > 0
        ? 60
        : 35;

  // 2. Repository familiarity (prior contributions, analyzed repos, and observed language volume)
  const analyzedRepos = (profile?.observedEvidence?.analyzedRepositories || []).map((r) =>
    r.toLowerCase(),
  );
  const contributedRepos = (params.previouslyContributedRepos || []).map((r) => r.toLowerCase());
  const directRepoFamiliarity =
    analyzedRepos.includes(repositoryFullName.toLowerCase()) ||
    contributedRepos.includes(repositoryFullName.toLowerCase());

  const normalizedRepoLang = repositoryLanguage
    ? normalizeSkillName(repositoryLanguage).toLowerCase()
    : '';
  const langMatch = normalizedRepoLang ? devSkills.has(normalizedRepoLang) : false;

  const observedLangBytes = profile?.observedEvidence?.languageBytes || {};
  const matchedLangBytes = repositoryLanguage
    ? Object.entries(observedLangBytes).find(
        ([k]) => normalizeSkillName(k).toLowerCase() === normalizedRepoLang,
      )?.[1] || 0
    : 0;

  let repositoryFamiliarity = 35;
  if (directRepoFamiliarity) {
    repositoryFamiliarity = 100;
  } else if (langMatch && matchedLangBytes >= 50000) {
    repositoryFamiliarity = 82;
  } else if (langMatch) {
    repositoryFamiliarity = 72;
  }

  // 3. Experience alignment
  const devExp = profile?.experienceLevel || 'intermediate';
  const gap = levelToNum(estimatedDifficulty) - levelToNum(devExp);
  const experienceAlignment = gap <= 0 ? 95 : gap === 1 ? 60 : 25;

  // 4. Testing readiness (cross-ecosystem testing signals)
  const requiresTesting =
    Boolean(params.hasTestExpectation) ||
    requiredSkills.some((s) => s.toLowerCase() === 'testing');
  const devHasTesting =
    devSkills.has('testing') ||
    devSkills.has('vitest') ||
    devSkills.has('jest') ||
    devSkills.has('pytest') ||
    devSkills.has('junit') ||
    devSkills.has('rspec') ||
    devSkills.has('phpunit') ||
    devSkills.has('playwright') ||
    devSkills.has('cypress');
  const testingReadiness = !requiresTesting ? 85 : devHasTesting ? 95 : 40;

  let readinessScore = Math.round(
    0.4 * technicalSkillReadiness +
      0.2 * repositoryFamiliarity +
      0.25 * experienceAlignment +
      0.15 * testingReadiness,
  );
  if (hasProfileContradiction || missingRepoDocs) {
    readinessScore = Math.min(readinessScore, 70);
  }

  let status: ReadinessStatus = 'Ready with Guidance';
  if (
    readinessScore >= 76 &&
    technicalSkillReadiness >= 60 &&
    !isSparseProfile &&
    !hasProfileContradiction &&
    !missingRepoDocs
  ) {
    status = 'Ready Now';
  } else if (readinessScore < 52 || technicalSkillReadiness < 35 || isSparseProfile) {
    status = 'Preparation Recommended';
  }

  const strengths: string[] = [];
  if (technicalSkillReadiness >= 65 && requiredSkills.length > 0) {
    strengths.push(`Covers ${matchedCount}/${requiredSkills.length} detected technical skills.`);
  }
  if (directRepoFamiliarity) {
    strengths.push(`Prior familiarity recorded for ${repositoryFullName}.`);
  } else if (langMatch && repositoryLanguage) {
    strengths.push(`Familiar with primary repository language (${repositoryLanguage}).`);
  }
  if (experienceAlignment >= 85) {
    strengths.push(`Experience level (${devExp}) aligns with ${estimatedDifficulty} task complexity.`);
  }
  if (devHasTesting) {
    strengths.push('Testing background recorded in developer profile.');
  }

  const preparationSuggestions: string[] = [];
  const missingSkills = requiredSkills.filter((s) => !devSkills.has(s.toLowerCase()));
  if (missingSkills.length > 0) {
    preparationSuggestions.push(
      `Review core concepts for missing skills: ${missingSkills.slice(0, 4).join(', ')}.`,
    );
  }
  if (!langMatch && repositoryLanguage) {
    preparationSuggestions.push(
      `Review ${repositoryLanguage} idioms and module conventions in ${repositoryFullName} before editing.`,
    );
  }
  if (requiresTesting && !devHasTesting) {
    preparationSuggestions.push(
      'Inspect the repository test suite configuration and write a minimal reproduction test before implementing your fix.',
    );
  }
  if (gap >= 1) {
    preparationSuggestions.push(
      `Issue complexity (${estimatedDifficulty}) exceeds your current ${devExp} level — break the change into smaller steps and check related merged PRs.`,
    );
  }
  if (!directRepoFamiliarity) {
    preparationSuggestions.push(
      `Index ${repositoryFullName} in the RAG workspace or read CONTRIBUTING.md to understand project layout.`,
    );
  }
  if (hasProfileContradiction) {
    preparationSuggestions.push(
      'Confirm your actual experience level and preferred difficulty in Profile Settings so recommendations calibrate accurately.',
    );
  }

  return {
    status,
    readinessScore: Math.max(0, Math.min(100, readinessScore)),
    dimensions: {
      technicalSkillReadiness,
      repositoryFamiliarity,
      experienceAlignment,
      testingReadiness,
    },
    strengths,
    preparationSuggestions,
    ...(missingEvidenceNotes.length > 0
      ? { missingEvidenceNote: missingEvidenceNotes.join(' ') }
      : {}),
  };
}
