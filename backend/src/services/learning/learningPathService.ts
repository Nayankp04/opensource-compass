import {
  DeveloperProfile,
  DifficultyLevel,
  GitHubIssueSummary,
  GitHubRepositorySummary,
  LearningPathItem,
  LearningRoadmapStage,
  StructuredLearningRoadmap,
} from '../../types/models';
import { getCombinedDeveloperSkills } from '../intelligence/recommendationEngine';
import { analyzeIssueRequirements } from '../intelligence/issueAnalyzer';

const LEARNING_CATALOG: Record<
  string,
  {
    level: DifficultyLevel;
    reason: string;
    topics: string[];
    resources: string[];
  }
> = {
  Testing: {
    level: 'beginner',
    reason: 'Most open-source maintainers require unit or regression tests alongside bug fixes and features.',
    topics: ['Unit test structure (Arrange-Act-Assert)', 'Mocking network calls', 'Writing reproduction tests for issues'],
    resources: ['Official documentation for Vitest, Jest, or Pytest', 'Repository CONTRIBUTING.md test commands'],
  },
  TypeScript: {
    level: 'intermediate',
    reason: 'TypeScript powers a large share of modern web & tooling repositories and prevents runtime regressions.',
    topics: ['Interfaces & type narrowing', 'Generics for reusable utilities', 'Strict null checks'],
    resources: ['TypeScript Handbook (Official Docs)', 'tsconfig.json strict mode guide'],
  },
  'REST APIs': {
    level: 'beginner',
    reason: 'Understanding HTTP status codes, validation, and error handling unlocks backend issue contributions.',
    topics: ['HTTP status semantics', 'Request schema validation with Zod', 'Pagination & rate-limit handling'],
    resources: ['MDN HTTP Documentation', 'Express.js Routing & Error Handling Guide'],
  },
  Accessibility: {
    level: 'beginner',
    reason: 'Accessibility improvements are high-impact, well-scoped contributions welcomed across frontend repositories.',
    topics: ['Keyboard navigation & focus management', 'Semantic HTML & ARIA attributes', 'Contrast & screen-reader labels'],
    resources: ['WAI-ARIA Authoring Practices Guide', 'MDN Accessibility Documentation'],
  },
  'CI/CD': {
    level: 'intermediate',
    reason: 'Automated checks validate every pull request; knowing workflows helps you debug build failures fast.',
    topics: ['GitHub Actions YAML workflows', 'Automated linting & typechecking', 'Dependency caching'],
    resources: ['GitHub Actions Official Documentation'],
  },
  Docker: {
    level: 'intermediate',
    reason: 'Containerized dev environments make reproducing complex backend issues predictable.',
    topics: ['Dockerfile layers & multi-stage builds', 'Docker Compose local services', 'Environment variable isolation'],
    resources: ['Docker Official Getting Started Guide'],
  },
  Git: {
    level: 'beginner',
    reason: 'Clean branching, rebasing, and atomic commits make maintainer reviews dramatically faster.',
    topics: ['Feature branch workflow', 'Resolving merge conflicts', 'Writing conventional commit messages'],
    resources: ['Pro Git Book (Official Documentation)', 'GitHub Pull Request Docs'],
  },
  'RAG & AI': {
    level: 'advanced',
    reason: 'AI developer tooling increasingly relies on safe document chunking, retrieval, and prompt grounding.',
    topics: ['Code chunking & metadata design', 'Lexical vs vector retrieval', 'Prompt grounding & redaction'],
    resources: ['Open-source RAG architecture documentation'],
  },
};

const GOAL_BLUEPRINTS: Record<
  string,
  {
    githubQuery: string;
    languageHint?: string;
    coreSkills: string[];
    docs: Array<{ label: string; url: string }>;
    level1Concepts: string[];
    level2Concepts: string[];
    level3Concepts: string[];
    level4Concepts: string[];
    miniProject: string;
  }
> = {
  python: {
    githubQuery: 'python beginner friendly fastapi OR flask OR cli',
    languageHint: 'Python',
    coreSkills: ['Python', 'Pytest', 'Virtual Environments', 'REST APIs', 'Type Hints'],
    docs: [
      { label: 'Official Python Tutorial', url: 'https://docs.python.org/3/tutorial/' },
      { label: 'Pytest Documentation', url: 'https://docs.pytest.org/en/stable/' },
    ],
    level1Concepts: ['Syntax, functions & list comprehensions', 'Virtual environments (venv / uv)', 'Reading & debugging tracebacks'],
    level2Concepts: ['Writing unit tests with pytest', 'HTTP requests & JSON APIs (FastAPI / Flask)', 'Type hints & Pydantic validation'],
    level3Concepts: ['Inspecting open-source Python package layouts', 'Adding CLI commands & edge-case tests', 'Refactoring utility modules cleanly'],
    level4Concepts: ['Triaging Python GitHub issues', 'Running repository CI checks locally', 'Submitting scoped bugfix Pull Requests'],
    miniProject: 'Build a typed GitHub issue triage CLI or FastAPI microservice with full pytest coverage.',
  },
  react: {
    githubQuery: 'react typescript components accessibility',
    languageHint: 'TypeScript',
    coreSkills: ['React', 'TypeScript', 'Tailwind CSS', 'Accessibility', 'Testing'],
    docs: [
      { label: 'React Official Docs (react.dev)', url: 'https://react.dev/learn' },
      { label: 'TypeScript Handbook', url: 'https://www.typescriptlang.org/docs/handbook/intro.html' },
    ],
    level1Concepts: ['Components, props & JSX composition', 'Hooks (useState, useEffect, useMemo)', 'Semantic HTML & CSS layout'],
    level2Concepts: ['TypeScript props & strict interfaces', 'ARIA accessibility & keyboard navigation', 'Component testing with Vitest / Testing Library'],
    level3Concepts: ['Routing, API fetching & loading/error states', 'Reading real open-source UI library components', 'Fixing state synchronization edge cases'],
    level4Concepts: ['Solving UI/accessibility issues in OSS repos', 'Verifying responsive layouts & builds', 'Opening clean documented frontend PRs'],
    miniProject: 'Build an accessible filterable open-source issue explorer in React + TypeScript with keyboard shortcuts.',
  },
  'node.js': {
    githubQuery: 'nodejs express typescript api middleware',
    languageHint: 'TypeScript',
    coreSkills: ['Node.js', 'Express', 'REST APIs', 'Authentication', 'Testing'],
    docs: [
      { label: 'Node.js Official Guides', url: 'https://nodejs.org/en/learn/getting-started/introduction-to-nodejs' },
      { label: 'Express.js Routing & Error Guide', url: 'https://expressjs.com/en/guide/routing.html' },
    ],
    level1Concepts: ['Async/await, Promises & event loop basics', 'Node modules & package.json scripts', 'HTTP status codes & JSON middleware'],
    level2Concepts: ['Input validation (Zod), error handling & rate limiting', 'REST endpoint design & auth sessions', 'Integration testing with Vitest / Supertest'],
    level3Concepts: ['Debugging backend API middleware chains', 'Caching & pagination patterns', 'Tracing open-source Express/Node codebases'],
    level4Concepts: ['Contributing middleware/validation fixes', 'Writing regression tests for edge cases', 'Verifying build & test suites cleanly'],
    miniProject: 'Create a rate-limited REST API service with schema validation and integration tests.',
  },
  'machine learning': {
    githubQuery: 'python scikit-learn OR pytorch machine learning',
    languageHint: 'Python',
    coreSkills: ['Python', 'NumPy', 'Data Splits & Evaluation Metrics', 'PyTorch / Scikit-Learn', 'Testing'],
    docs: [
      { label: 'Scikit-Learn User Guide', url: 'https://scikit-learn.org/stable/user_guide.html' },
      { label: 'PyTorch Tutorials', url: 'https://pytorch.org/tutorials/' },
    ],
    level1Concepts: ['Linear algebra & vectorized NumPy arrays', 'Train/validation/test split discipline', 'Classification & ranking metrics (Precision, NDCG, F1)'],
    level2Concepts: ['Supervised baselines (Logistic Regression, Trees)', 'Preventing data leakage & overfitting', 'Reproducible random seeds & experiment logging'],
    level3Concepts: ['Evaluating real ML library utilities & preprocessing pipelines', 'Adding unit tests for numerical edge cases', 'Benchmarking latency & accuracy'],
    level4Concepts: ['Contributing documentation/tests to OSS ML toolkits', 'Fixing data validation bugs safely', 'Preparing reproducible PR benchmarks'],
    miniProject: 'Implement a pairwise ranking & evaluation script comparing baseline vs trained weights on a public dataset.',
  },
  'generative ai': {
    githubQuery: 'llm rag evaluation typescript OR python',
    languageHint: 'Python',
    coreSkills: ['Python / TypeScript', 'Prompt Grounding', 'RAG Retrieval', 'Security & Guardrails', 'Testing'],
    docs: [
      { label: 'HuggingFace NLP / LLM Course', url: 'https://huggingface.co/learn/llm-course/' },
      { label: 'OWASP LLM Top 10 Security', url: 'https://owasp.org/www-project-top-10-for-large-language-model-applications/' },
    ],
    level1Concepts: ['LLM API messages, tokens & temperature', 'Structured JSON schema outputs', 'Separating trusted instructions vs untrusted input'],
    level2Concepts: ['Document chunking & lexical/vector retrieval (BM25 + embeddings)', 'Prompt-injection defense & verification checks', 'Grounded citation auditing'],
    level3Concepts: ['Building repository-aware Q&A pipelines', 'Automated hallucination & pass-rate benchmarking', 'Handling upstream API 429 rate-limits gracefully'],
    level4Concepts: ['Contributing evaluation harnesses & RAG fixes to AI repos', 'Improving prompt grounding safety', 'Adding deterministic verification tests'],
    miniProject: 'Build a grounded RAG code-explainer that verifies every cited file path against a repository tree.',
  },
  devops: {
    githubQuery: 'docker kubernetes github-actions ci',
    coreSkills: ['Docker', 'CI/CD', 'Shell', 'Git', 'Security'],
    docs: [
      { label: 'Docker Official Get Started', url: 'https://docs.docker.com/get-started/' },
      { label: 'GitHub Actions Docs', url: 'https://docs.github.com/en/actions' },
    ],
    level1Concepts: ['Linux CLI fundamentals & environment variables', 'Git branching & rebase hygiene', 'Container images vs running containers'],
    level2Concepts: ['Multi-stage Dockerfiles & Docker Compose', 'GitHub Actions CI/CD workflows (lint, test, build)', 'Caching dependencies in CI'],
    level3Concepts: ['Reading .github/workflows in real OSS repos', 'Debugging flaky CI steps & container networking', 'Hardening container security & secrets handling'],
    level4Concepts: ['Improving CI/workflow reproducibility in OSS repos', 'Updating container setup docs', 'Testing reproducible builds before PR'],
    miniProject: 'Containerize a full-stack app with multi-stage Dockerfiles and automated GitHub Actions tests.',
  },
};

function resolveBlueprint(goal: string) {
  const lower = goal.trim().toLowerCase();
  for (const [key, bp] of Object.entries(GOAL_BLUEPRINTS)) {
    if (lower === key || lower.includes(key)) {
      return bp;
    }
  }
  return {
    githubQuery: `${goal.trim()} beginner friendly open source`,
    languageHint: undefined,
    coreSkills: [goal.trim(), 'Git', 'Testing', 'Documentation', 'Debugging'],
    docs: [
      { label: `GitHub Open Source Guides`, url: 'https://opensource.guide/how-to-contribute/' },
      { label: `MDN / Official Language Docs`, url: 'https://developer.mozilla.org/' },
    ],
    level1Concepts: [`Core fundamentals of ${goal}`, 'Git clone, branch & commit workflow', 'Reading README & architecture docs'],
    level2Concepts: [`Practical development patterns in ${goal}`, 'Writing reproduction & unit tests', 'Debugging errors & stack traces'],
    level3Concepts: [`Exploring real open-source ${goal} repositories`, 'Tracing module boundaries & dependencies', 'Adding scoped enhancements cleanly'],
    level4Concepts: [`Solving real open issues in ${goal} repositories`, 'Running repository verification checks', 'Submitting well-tested Pull Requests'],
    miniProject: `Build a small, tested open-source style utility focused on ${goal} with clean README docs.`,
  };
}

function buildYoutubeSearchUrl(query: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}

export const learningPathService = {
  generateRecommendations(
    profile: Partial<DeveloperProfile> | null,
    targetIssues: GitHubIssueSummary[] = []
  ): Array<Omit<LearningPathItem, 'documentId' | 'uid'>> {
    const devSkills = new Set(getCombinedDeveloperSkills(profile).map((s) => s.toLowerCase()));
    const missingFreq = new Map<string, GitHubIssueSummary[]>();

    for (const issue of targetIssues) {
      const analysis = analyzeIssueRequirements(issue);
      for (const req of analysis.requiredSkills) {
        if (!devSkills.has(req.toLowerCase())) {
          const list = missingFreq.get(req) || [];
          list.push(issue);
          missingFreq.set(req, list);
        }
      }
    }

    const candidates = new Set<string>(Array.from(missingFreq.keys()));
    for (const core of ['Testing', 'TypeScript', 'REST APIs', 'Accessibility', 'CI/CD', 'Git']) {
      if (!devSkills.has(core.toLowerCase())) {
        candidates.add(core);
      }
    }

    return Array.from(candidates)
      .slice(0, 6)
      .map((skillName) => {
        const meta = LEARNING_CATALOG[skillName] || {
          level: 'intermediate' as DifficultyLevel,
          reason: `Appears in open-source issues aligned with your target repositories.`,
          topics: [`Core ${skillName} fundamentals`, `Debugging common ${skillName} errors`, `Reading ${skillName} patterns in OSS repos`],
          resources: [`Official ${skillName} documentation`, 'Repository README & CONTRIBUTING guide'],
        };
        const related = (missingFreq.get(skillName) || []).slice(0, 3).map((iss) => ({
          title: iss.title,
          repositoryName: iss.repositoryFullName,
          issueUrl: iss.htmlUrl,
        }));

        return {
          skillName,
          priority: related.length >= 2 ? 'high' : related.length === 1 ? 'medium' : 'low',
          level: meta.level,
          reasonToLearn: meta.reason,
          suggestedTopics: meta.topics,
          relatedIssues: related,
          progress: 0,
          resources: meta.resources,
        };
      });
  },

  buildStructuredRoadmap(params: {
    uid: string;
    goal: string;
    profile: Partial<DeveloperProfile> | null;
    liveRepos: GitHubRepositorySummary[];
    liveIssues: GitHubIssueSummary[];
    previousCompletedStages?: number[];
  }): StructuredLearningRoadmap {
    const cleanGoal = params.goal.trim() || 'Open Source Development';
    const bp = resolveBlueprint(cleanGoal);
    const devSkills = new Set(getCombinedDeveloperSkills(params.profile).map((s) => s.toLowerCase()));

    const existingMatchedSkills = bp.coreSkills.filter((s) => devSkills.has(s.toLowerCase()));
    const missingSkills = bp.coreSkills.filter((s) => !devSkills.has(s.toLowerCase()));
    const completedSet = new Set(params.previousCompletedStages || []);

    const mapRepo = (r: GitHubRepositorySummary, stageLabel: string) => ({
      fullName: r.fullName,
      url: r.htmlUrl,
      description: r.description || `Open-source ${r.language || ''} repository`,
      language: r.language,
      usefulPaths: ['README.md', 'CONTRIBUTING.md', 'src/', 'tests/'],
      prerequisites: existingMatchedSkills.slice(0, 2).length > 0 ? ['Git basics', ...existingMatchedSkills.slice(0, 1)] : ['Git basics', `${cleanGoal} fundamentals`],
      relationToGoal: `Verified GitHub repository (${r.stargazersCount.toLocaleString()} stars) aligned with ${stageLabel} for ${cleanGoal}.`,
    });

    const stageRepos = (sliceStart: number, stageLabel: string) => {
      const picked = params.liveRepos.slice(sliceStart, sliceStart + 2);
      return picked.map((r) => mapRepo(r, stageLabel));
    };

    const practiceIssues = params.liveIssues.slice(0, 4).map((iss) => {
      const req = analyzeIssueRequirements(iss);
      return {
        title: iss.title,
        repositoryName: iss.repositoryFullName,
        issueNumber: iss.number,
        issueUrl: iss.htmlUrl,
        difficulty: req.estimatedDifficulty,
      };
    });

    const stages: LearningRoadmapStage[] = [
      {
        stageNumber: 1,
        levelLabel: 'LEVEL 1 – Fundamentals',
        title: `${cleanGoal} Foundations & Setup`,
        summary: 'Build mental models, environment setup, and repository navigation habits.',
        completed: completedSet.has(1),
        concepts: bp.level1Concepts,
        recommendedRepositories: stageRepos(0, 'Level 1 Fundamentals'),
        documentationLinks: bp.docs,
        youtubeResources: [
          {
            title: `${cleanGoal} Beginner Tutorial & Setup Walkthrough`,
            channelOrSource: 'YouTube Verified Search',
            url: buildYoutubeSearchUrl(`${cleanGoal} beginner tutorial setup`),
            note: 'Verified YouTube search query (choose any highly rated walkthrough matching your OS).',
          },
        ],
        practicalExercises: [
          `Clone one repository above locally and inspect README.md and package/dependency manifests.`,
          `Create a practice branch locally and trace the main entry file.`,
        ],
        miniProject: `Create a documented starter script/component using ${cleanGoal} fundamentals.`,
        practiceIssues: [],
      },
      {
        stageNumber: 2,
        levelLabel: 'LEVEL 2 – Practical Development',
        title: `Testing, Tooling & Patterns in ${cleanGoal}`,
        summary: 'Practice writing reliable code, tests, and validation scripts used in real teams.',
        completed: completedSet.has(2),
        concepts: bp.level2Concepts,
        recommendedRepositories: stageRepos(1, 'Level 2 Practical Development'),
        documentationLinks: bp.docs,
        youtubeResources: [
          {
            title: `${cleanGoal} Testing & Best Practices Tutorial`,
            channelOrSource: 'YouTube Verified Search',
            url: buildYoutubeSearchUrl(`${cleanGoal} unit testing best practices tutorial`),
            note: 'Verified YouTube search query focused on testing and debugging.',
          },
        ],
        practicalExercises: [
          `Add 2–3 unit tests covering edge cases in your local practice project.`,
          `Run tests and inspect coverage or error output before committing.`,
        ],
        miniProject: bp.miniProject,
        practiceIssues: practiceIssues.slice(0, 1),
      },
      {
        stageNumber: 3,
        levelLabel: 'LEVEL 3 – Real-World Projects',
        title: `Reading & Debugging Real ${cleanGoal} Codebases`,
        summary: 'Navigate multi-folder repositories, issue threads, and module interactions.',
        completed: completedSet.has(3),
        concepts: bp.level3Concepts,
        recommendedRepositories: stageRepos(2, 'Level 3 Real-World Projects'),
        documentationLinks: [
          ...bp.docs,
          { label: 'How to Read Open Source Code (GitHub Guides)', url: 'https://opensource.guide/how-to-contribute/' },
        ],
        youtubeResources: [
          {
            title: `How to Contribute to Open Source (${cleanGoal} walkthrough)`,
            channelOrSource: 'YouTube Verified Search',
            url: buildYoutubeSearchUrl(`how to contribute to open source ${cleanGoal}`),
            note: 'Verified YouTube search query on real PR workflows.',
          },
        ],
        practicalExercises: [
          `Paste one of the recommended repositories into AI Assistant (Mode B: Understand a Repository) to map its architecture.`,
          `Pick a small bug or documentation issue and locate the exact files involved.`,
        ],
        miniProject: `Reproduce a real open GitHub issue locally and write a failing test case for it.`,
        practiceIssues: practiceIssues.slice(1, 3),
      },
      {
        stageNumber: 4,
        levelLabel: 'LEVEL 4 – Open-Source Contribution',
        title: `Ship Your First Verified Pull Request`,
        summary: 'Implement fixes, validate in Testing Lab, open a PR, and track merge status.',
        completed: completedSet.has(4),
        concepts: bp.level4Concepts,
        recommendedRepositories: stageRepos(3, 'Level 4 Open-Source Contribution'),
        documentationLinks: [
          { label: 'Creating a Pull Request (GitHub Docs)', url: 'https://docs.github.com/en/pull-requests' },
        ],
        youtubeResources: [
          {
            title: 'GitHub Pull Request & Code Review Workflow',
            channelOrSource: 'YouTube Verified Search',
            url: buildYoutubeSearchUrl('github pull request workflow open source tutorial'),
            note: 'Verified YouTube search query for PR hygiene and review feedback.',
          },
        ],
        practicalExercises: [
          `Analyze your chosen issue in AI Assistant (Mode A: Solve an Issue).`,
          `Verify test commands in Testing Lab, run checks locally, and submit your Pull Request.`,
        ],
        miniProject: `Open and verify a live GitHub Pull Request under My Contributions.`,
        practiceIssues,
      },
    ];

    return {
      uid: params.uid,
      goal: cleanGoal,
      existingMatchedSkills,
      missingSkills,
      stages,
      generatedAt: new Date().toISOString(),
    };
  },

  getSearchQueryForGoal(goal: string): { query: string; language?: string } {
    const bp = resolveBlueprint(goal);
    return { query: bp.githubQuery, language: bp.languageHint };
  },
};
