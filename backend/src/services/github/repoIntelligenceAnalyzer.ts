import { ApiError } from '../../utils/ApiError';
import { isAllowedSourceFile } from '../rag/codeChunker';
import { githubApiService, sanitizeRepoSegment } from './githubApiService';
import { mapGitHubIssue } from './issueService';
import { mapGitHubRepository } from './repositoryService';

export function parseGitHubRepoInput(input: string): { owner: string; repo: string } {
  const trimmed = input.trim().replace(/\.git$/i, '').replace(/\/+$/, '');
  if (!trimmed) {
    throw ApiError.badRequest('Repository URL or owner/repo identifier is required.');
  }

  let owner = '';
  let repo = '';

  if (/^https?:\/\//i.test(trimmed) || trimmed.toLowerCase().startsWith('github.com/')) {
    const normalizedUrl = trimmed.startsWith('http') ? trimmed : `https://${trimmed}`;
    let parsed: URL;
    try {
      parsed = new URL(normalizedUrl);
    } catch {
      throw ApiError.badRequest('Invalid repository URL. Expected https://github.com/owner/repo.');
    }
    if (!/^(www\.)?github\.com$/i.test(parsed.hostname)) {
      throw ApiError.badRequest('Only public GitHub URLs (github.com/owner/repo) are supported.');
    }
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length < 2) {
      throw ApiError.badRequest('GitHub URL must include both owner and repository name.');
    }
    owner = parts[0];
    repo = parts[1];
  } else {
    const parts = trimmed.split('/').filter(Boolean);
    if (parts.length !== 2) {
      throw ApiError.badRequest('Expected owner/repo or https://github.com/owner/repo format.');
    }
    owner = parts[0];
    repo = parts[1];
  }

  return {
    owner: sanitizeRepoSegment(owner),
    repo: sanitizeRepoSegment(repo),
  };
}

export interface RepositoryQualityReport {
  repository: ReturnType<typeof mapGitHubRepository>;
  observedFacts: {
    daysSinceLastPush: number;
    archived: boolean;
    hasReadme: boolean;
    readmeLengthChars: number;
    hasContributingGuide: boolean;
    hasCodeOfConduct: boolean;
    hasIssueTemplates: boolean;
    hasCiWorkflows: boolean;
    ciWorkflowFiles: string[];
    hasTestsDirectoryOrFiles: boolean;
    testFilesDetectedCount: number;
    sampleTestFiles: string[];
    hasDocsDirectory: boolean;
    totalTreeFilesSampled: number;
    topLevelFolders: string[];
    manifestDetected: string | null;
    detectedScripts: Record<string, string>;
    topDependencies: string[];
    openIssuesSampled: number;
    openIssuesWithDetailedBody: number;
    openIssuesWithGoodFirstOrHelpWanted: number;
  };
  estimatedAssessments: {
    complexity: 'beginner' | 'intermediate' | 'advanced';
    contributorFriendliness: 'High' | 'Moderate' | 'Needs Onboarding Docs';
    transparentRubric: {
      totalPoints: number;
      maxPoints: number;
      criteria: Array<{ label: string; points: number; maxPoints: number; basis: string }>;
    };
    strengths: string[];
    weaknesses: string[];
    maintenanceConcerns: string[];
    documentationGaps: string[];
    contributionOpportunities: Array<{
      title: string;
      difficulty: 'beginner' | 'intermediate' | 'advanced';
      reason: string;
    }>;
  };
}

export interface RepositoryTestingGuide {
  repositoryFullName: string;
  detectedEcosystem: string;
  verifiedManifests: string[];
  ciWorkflowsDetected: string[];
  verifiedCommands: Array<{
    command: string;
    purpose: string;
    verifiedInFile: string;
  }>;
  testFilesSample: string[];
  environmentPrerequisites: string[];
  executionSafetyNotice: string;
}

async function fetchManifestIfPresent(
  owner: string,
  repo: string,
  treePaths: string[],
): Promise<{
  manifestName: string | null;
  rawContent: string;
  scripts: Record<string, string>;
  dependencies: string[];
  ecosystem: string;
}> {
  const lowerSet = new Map(treePaths.map((p) => [p.toLowerCase(), p]));
  const candidates = ['package.json', 'pyproject.toml', 'requirements.txt', 'cargo.toml', 'go.mod'];

  for (const cand of candidates) {
    const actualPath = lowerSet.get(cand);
    if (!actualPath) continue;
    try {
      const raw = await githubApiService.getFileContent(owner, repo, actualPath);
      if (cand === 'package.json') {
        try {
          const pkg = JSON.parse(raw) as {
            scripts?: Record<string, string>;
            dependencies?: Record<string, string>;
            devDependencies?: Record<string, string>;
          };
          return {
            manifestName: actualPath,
            rawContent: raw,
            scripts: pkg.scripts || {},
            dependencies: [
              ...Object.keys(pkg.dependencies || {}),
              ...Object.keys(pkg.devDependencies || {}),
            ].slice(0, 20),
            ecosystem: 'Node.js / TypeScript / JavaScript',
          };
        } catch {
          return {
            manifestName: actualPath,
            rawContent: raw,
            scripts: {},
            dependencies: [],
            ecosystem: 'Node.js',
          };
        }
      }
      if (cand === 'pyproject.toml' || cand === 'requirements.txt') {
        const hasPytest = /pytest/i.test(raw);
        const scripts: Record<string, string> = {};
        if (hasPytest) scripts.test = 'pytest';
        return {
          manifestName: actualPath,
          rawContent: raw,
          scripts,
          dependencies: [],
          ecosystem: 'Python',
        };
      }
      if (cand === 'cargo.toml') {
        return {
          manifestName: actualPath,
          rawContent: raw,
          scripts: { test: 'cargo test', build: 'cargo build' },
          dependencies: [],
          ecosystem: 'Rust',
        };
      }
      if (cand === 'go.mod') {
        return {
          manifestName: actualPath,
          rawContent: raw,
          scripts: { test: 'go test ./...', build: 'go build ./...' },
          dependencies: [],
          ecosystem: 'Go',
        };
      }
    } catch {
      // Ignore transient manifest read failures
    }
  }

  return {
    manifestName: null,
    rawContent: '',
    scripts: {},
    dependencies: [],
    ecosystem: 'Unknown / Polyglot',
  };
}

export const repoIntelligenceAnalyzer = {
  async analyzeRepositoryQuality(
    repoInput: string,
  ): Promise<RepositoryQualityReport> {
    const { owner, repo } = parseGitHubRepoInput(repoInput);

    const rawRepo = await githubApiService.getRepository(owner, repo);
    const repository = mapGitHubRepository(rawRepo, false);
    const branch = repository.defaultBranch || 'main';

    const [readme, treeRaw, rawIssues] = await Promise.all([
      githubApiService.getRepositoryReadme(owner, repo).catch(() => ''),
      githubApiService.getRepositoryTree(owner, repo, branch).catch(() => ({ tree: [] })),
      githubApiService
        .getRepositoryIssues(owner, repo, { state: 'open', perPage: 15 })
        .catch(() => []),
    ]);

    const blobPaths = (treeRaw.tree || [])
      .filter((n) => n.type === 'blob' && Boolean(n.path))
      .map((n) => n.path)
      .filter((p) => isAllowedSourceFile(p, 512000).allowed || /\.(md|json|toml|ya?ml|txt)$/i.test(p));

    const manifest = await fetchManifestIfPresent(owner, repo, blobPaths);

    const lowerPaths = blobPaths.map((p) => p.toLowerCase());
    const hasContributingGuide = lowerPaths.some((p) => p.includes('contributing'));
    const hasCodeOfConduct = lowerPaths.some((p) => p.includes('code_of_conduct'));
    const hasIssueTemplates = lowerPaths.some((p) => p.startsWith('.github/issue_template'));
    const ciWorkflowFiles = blobPaths.filter((p) => /^\.github\/workflows\/.+\.ya?ml$/i.test(p));
    const sampleTestFiles = blobPaths.filter((p) =>
      /(^|\/)(tests?|__tests__|spec)\b|\.(test|spec)\.[a-z0-9]+$/i.test(p),
    );
    const hasDocsDirectory = lowerPaths.some((p) => p.startsWith('docs/'));
    const topLevelFolders = Array.from(
      new Set(
        blobPaths
          .filter((p) => p.includes('/'))
          .map((p) => p.split('/')[0]),
      ),
    ).slice(0, 12);

    const openIssues = rawIssues
      .filter((item) => !item.pull_request && item.state === 'open')
      .map((item) => mapGitHubIssue(item, repository.fullName, false));

    const openIssuesWithDetailedBody = openIssues.filter((i) => i.body.trim().length >= 120).length;
    const openIssuesWithGoodFirstOrHelpWanted = openIssues.filter((i) =>
      i.labels.some((l) => /good first issue|help wanted/i.test(l)),
    ).length;

    const daysSinceLastPush = Math.max(
      0,
      Math.round((Date.now() - new Date(repository.pushedAt).getTime()) / 86400000),
    );
    const archived = Boolean(rawRepo.archived);
    const hasReadme = Boolean(readme && readme.trim().length > 0);
    const readmeLengthChars = readme ? readme.trim().length : 0;

    // Transparent rubric strictly computed from observed repository facts
    const criteria = [
      {
        label: 'README Documentation',
        points: readmeLengthChars >= 500 ? 20 : hasReadme ? 10 : 0,
        maxPoints: 20,
        basis: hasReadme ? `README.md present (${readmeLengthChars} chars)` : 'No README.md detected',
      },
      {
        label: 'Contribution Guidelines & Templates',
        points: (hasContributingGuide ? 15 : 0) + (hasIssueTemplates ? 5 : 0),
        maxPoints: 20,
        basis: `${hasContributingGuide ? 'CONTRIBUTING file present' : 'Missing CONTRIBUTING guide'}; ${hasIssueTemplates ? 'Issue templates present' : 'No issue templates'}`,
      },
      {
        label: 'Automated Tests & CI Checks',
        points: (sampleTestFiles.length > 0 ? 15 : 0) + (ciWorkflowFiles.length > 0 ? 10 : 0),
        maxPoints: 25,
        basis: `${sampleTestFiles.length} test file(s), ${ciWorkflowFiles.length} GitHub Actions workflow(s)`,
      },
      {
        label: 'Maintenance Recency',
        points: archived ? 0 : daysSinceLastPush <= 14 ? 20 : daysSinceLastPush <= 60 ? 12 : 4,
        maxPoints: 20,
        basis: archived ? 'Repository is archived' : `Last push ${daysSinceLastPush} day(s) ago`,
      },
      {
        label: 'Open Issue Onboarding Clarity',
        points:
          openIssues.length > 0
            ? Math.round((openIssuesWithDetailedBody / openIssues.length) * 10) +
              (openIssuesWithGoodFirstOrHelpWanted > 0 ? 5 : 0)
            : 5,
        maxPoints: 15,
        basis: `${openIssuesWithDetailedBody}/${openIssues.length} sampled open issues have detailed descriptions`,
      },
    ];

    const totalPoints = criteria.reduce((sum, c) => sum + c.points, 0);
    const maxPoints = criteria.reduce((sum, c) => sum + c.maxPoints, 0);
    const contributorFriendliness: 'High' | 'Moderate' | 'Needs Onboarding Docs' =
      totalPoints >= 75 ? 'High' : totalPoints >= 50 ? 'Moderate' : 'Needs Onboarding Docs';

    const complexity: 'beginner' | 'intermediate' | 'advanced' =
      repository.stargazersCount > 20000 || blobPaths.length > 350
        ? 'advanced'
        : repository.stargazersCount > 1500 || blobPaths.length > 80
          ? 'intermediate'
          : 'beginner';

    const strengths: string[] = [];
    const weaknesses: string[] = [];
    const maintenanceConcerns: string[] = [];
    const documentationGaps: string[] = [];
    const contributionOpportunities: Array<{
      title: string;
      difficulty: 'beginner' | 'intermediate' | 'advanced';
      reason: string;
    }> = [];

    if (readmeLengthChars >= 500) strengths.push('Comprehensive README with setup overview.');
    if (hasContributingGuide) strengths.push('Dedicated contributor guidelines present.');
    if (sampleTestFiles.length > 0) strengths.push(`${sampleTestFiles.length} test files detected in repository tree.`);
    if (ciWorkflowFiles.length > 0) strengths.push(`${ciWorkflowFiles.length} CI workflow(s) automate PR checks.`);
    if (daysSinceLastPush <= 14 && !archived) strengths.push('Active maintenance with pushes within the last 14 days.');

    if (!hasReadme || readmeLengthChars < 300) {
      weaknesses.push('README is missing or brief (< 300 chars).');
      documentationGaps.push('Expand README with local installation, scripts, and project architecture.');
    }
    if (!hasContributingGuide) {
      weaknesses.push('No CONTRIBUTING.md guide found.');
      documentationGaps.push('Add CONTRIBUTING.md explaining branch naming, PR checklist, and test steps.');
      contributionOpportunities.push({
        title: 'Author or improve CONTRIBUTING.md onboarding workflow',
        difficulty: 'beginner',
        reason: 'Verified gap: no contributing guide detected in the repository tree.',
      });
    }
    if (sampleTestFiles.length === 0) {
      weaknesses.push('No explicit test suite directory or test files detected in sampled tree.');
      contributionOpportunities.push({
        title: 'Add starter unit tests and verification script documentation',
        difficulty: 'intermediate',
        reason: 'Low test file coverage detected in sampled tree.',
      });
    }
    if (!hasDocsDirectory) {
      documentationGaps.push('No dedicated docs/ directory detected for module architecture.');
    }
    if (archived) {
      maintenanceConcerns.push('Repository is archived — PRs will likely not be merged.');
    } else if (daysSinceLastPush > 90) {
      maintenanceConcerns.push(`Last commit push was ${daysSinceLastPush} days ago; check maintainer responsiveness before big PRs.`);
    }
    if (openIssues.length > 0 && openIssuesWithGoodFirstOrHelpWanted > 0) {
      contributionOpportunities.push({
        title: `Triage ${openIssuesWithGoodFirstOrHelpWanted} beginner/help-wanted open issues`,
        difficulty: 'beginner',
        reason: 'Maintainers explicitly tagged open issues seeking external contributors.',
      });
    }
    if (contributionOpportunities.length === 0) {
      contributionOpportunities.push({
        title: 'Inspect open issues and verify reproduction tests',
        difficulty: complexity === 'advanced' ? 'intermediate' : complexity,
        reason: 'Codebase and CI checks are well structured for scoped bugfix or test PRs.',
      });
    }

    return {
      repository,
      observedFacts: {
        daysSinceLastPush,
        archived,
        hasReadme,
        readmeLengthChars,
        hasContributingGuide,
        hasCodeOfConduct,
        hasIssueTemplates,
        hasCiWorkflows: ciWorkflowFiles.length > 0,
        ciWorkflowFiles: ciWorkflowFiles.slice(0, 6),
        hasTestsDirectoryOrFiles: sampleTestFiles.length > 0,
        testFilesDetectedCount: sampleTestFiles.length,
        sampleTestFiles: sampleTestFiles.slice(0, 8),
        hasDocsDirectory,
        totalTreeFilesSampled: blobPaths.length,
        topLevelFolders,
        manifestDetected: manifest.manifestName,
        detectedScripts: manifest.scripts,
        topDependencies: manifest.dependencies,
        openIssuesSampled: openIssues.length,
        openIssuesWithDetailedBody,
        openIssuesWithGoodFirstOrHelpWanted,
      },
      estimatedAssessments: {
        complexity,
        contributorFriendliness,
        transparentRubric: {
          totalPoints,
          maxPoints,
          criteria,
        },
        strengths,
        weaknesses,
        maintenanceConcerns,
        documentationGaps,
        contributionOpportunities,
      },
    };
  },

  async extractTestingGuide(
    repoInput: string,
  ): Promise<RepositoryTestingGuide> {
    const { owner, repo } = parseGitHubRepoInput(repoInput);
    const rawRepo = await githubApiService.getRepository(owner, repo);
    const branch = String(rawRepo.default_branch || 'main');
    const treeRaw = await githubApiService
      .getRepositoryTree(owner, repo, branch)
      .catch(() => ({ tree: [] }));

    const blobPaths = (treeRaw.tree || [])
      .filter((n) => n.type === 'blob' && Boolean(n.path))
      .map((n) => n.path);

    const manifest = await fetchManifestIfPresent(owner, repo, blobPaths);
    const ciWorkflowFiles = blobPaths.filter((p) => /^\.github\/workflows\/.+\.ya?ml$/i.test(p));
    const testFilesSample = blobPaths
      .filter((p) => /(^|\/)(tests?|__tests__|spec)\b|\.(test|spec)\.[a-z0-9]+$/i.test(p))
      .slice(0, 10);

    const verifiedCommands: RepositoryTestingGuide['verifiedCommands'] = [];
    const verifiedManifests: string[] = manifest.manifestName ? [manifest.manifestName] : [];

    if (manifest.manifestName === 'package.json') {
      const relevantKeys = ['test', 'test:unit', 'build', 'typecheck', 'lint', 'check'];
      for (const k of relevantKeys) {
        if (manifest.scripts[k]) {
          verifiedCommands.push({
            command: `npm run ${k}`,
            purpose: `Runs "${manifest.scripts[k]}" defined in package.json`,
            verifiedInFile: 'package.json',
          });
        }
      }
    } else {
      for (const [purpose, cmd] of Object.entries(manifest.scripts)) {
        verifiedCommands.push({
          command: cmd,
          purpose: `${purpose} check verified via ${manifest.manifestName}`,
          verifiedInFile: manifest.manifestName || 'manifest',
        });
      }
    }

    const prerequisites: string[] = [];
    if (manifest.manifestName === 'package.json') prerequisites.push('Node.js + npm / pnpm installed locally');
    if (manifest.ecosystem === 'Python') prerequisites.push('Python virtual environment + dependencies installed');
    if (manifest.ecosystem === 'Rust') prerequisites.push('Rust toolchain (cargo / rustc)');
    if (manifest.ecosystem === 'Go') prerequisites.push('Go toolchain installed');

    return {
      repositoryFullName: `${owner}/${repo}`,
      detectedEcosystem: manifest.ecosystem,
      verifiedManifests,
      ciWorkflowsDetected: ciWorkflowFiles.slice(0, 5),
      verifiedCommands,
      testFilesSample,
      environmentPrerequisites: prerequisites,
      executionSafetyNotice:
        'Security policy: Arbitrary remote GitHub repository code is never executed on OpenSource Compass servers. Commands above are verified directly from repository manifests for safe local execution.',
    };
  },
};
