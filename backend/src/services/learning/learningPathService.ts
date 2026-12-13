import { DeveloperProfile, DifficultyLevel, GitHubIssueSummary, LearningPathItem } from '../../types/models';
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
    // Always ensure core open-source skills are recommended if missing from profile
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
};
