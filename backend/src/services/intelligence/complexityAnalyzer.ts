import { DifficultyLevel } from '../../types/models';

export interface ComplexityEstimate {
  difficulty: DifficultyLevel;
  complexityScore: number; // 0 (simplest) to 100 (most complex)
  estimatedEffort: string;
  signals: string[];
  hasMisleadingGoodFirstIssueLabel?: boolean;
}

const ADVANCED_KEYWORDS = [
  'architecture',
  'concurrency',
  'race condition',
  'deadlock',
  'memory leak',
  'lock ordering',
  'multi-module',
  'circuit breaker',
  'breaking change',
  'breaking-change',
  'migration',
  'performance',
  'compiler',
  'scheduler',
  'distributed',
  'security',
  'cryptography',
  'redesign',
  'worker threads',
];

const INTERMEDIATE_KEYWORDS = [
  'refactor',
  'pagination',
  'caching',
  'correlation',
  'diagnostics',
  'structured logging',
  'optimization',
  'middleware',
  'rate limit',
];

const BEGINNER_KEYWORDS = [
  'typo',
  'documentation',
  'readme',
  'first-timers-only',
  'tooltip',
  'placeholder',
  'css',
  'lint',
  'warning',
  'aria',
  'keyboard navigation',
];

export function estimateIssueComplexity(input: {
  title: string;
  body: string;
  labels: string[];
  commentsCount: number;
}): ComplexityEstimate {
  const lowerLabels = input.labels.map((l) => l.toLowerCase());
  const combined = `${input.title} ${input.body} ${lowerLabels.join(' ')}`.toLowerCase();
  const signals: string[] = [];
  let score = 40; // baseline intermediate-low

  const hasGoodFirstIssue = lowerLabels.some(
    (l) => l.includes('good first issue') || l.includes('beginner'),
  );
  const hasAdvancedLabel = lowerLabels.some((l) =>
    ['architecture', 'concurrency', 'breaking-change', 'performance', 'security'].includes(l),
  );

  const advancedHits = ADVANCED_KEYWORDS.filter((kw) => combined.includes(kw));
  const intermediateHits = INTERMEDIATE_KEYWORDS.filter((kw) => combined.includes(kw));
  const beginnerHits = BEGINNER_KEYWORDS.filter((kw) => combined.includes(kw));

  const hasStrongAdvancedEvidence = advancedHits.length >= 2 || (advancedHits.length >= 1 && hasAdvancedLabel);

  if (hasGoodFirstIssue) {
    if (hasStrongAdvancedEvidence) {
      signals.push(
        'Carries "good first issue" label, but technical scope indicates advanced complexity (label discounted)',
      );
    } else {
      score -= 18;
      signals.push('Labeled as beginner-friendly');
    }
  }

  if (advancedHits.length > 0) {
    const boost = hasStrongAdvancedEvidence
      ? Math.max(30, Math.min(45, advancedHits.length * 12))
      : Math.min(35, advancedHits.length * 10);
    score += boost;
    signals.push(`Contains advanced technical indicators (${advancedHits.slice(0, 3).join(', ')})`);
  }

  if (intermediateHits.length > 0 && !hasStrongAdvancedEvidence) {
    score += Math.min(14, intermediateHits.length * 6);
    signals.push(`Contains intermediate scope indicators (${intermediateHits.slice(0, 3).join(', ')})`);
  }

  if (beginnerHits.length > 0 && !hasStrongAdvancedEvidence) {
    score -= Math.min(20, beginnerHits.length * 7);
    signals.push(`Contains focused/scoped indicators (${beginnerHits.slice(0, 3).join(', ')})`);
  }

  if (input.body.length > 1500) {
    score += 12;
    signals.push('Detailed specification or multi-part requirements');
  } else if (input.body.length < 220) {
    score += 5;
    signals.push('Brief issue description (may require reading code to clarify scope)');
  }

  if (input.commentsCount >= 8) {
    score += 10;
    signals.push(`Active discussion (${input.commentsCount} comments)`);
  }

  const clamped = Math.max(10, Math.min(95, score));

  let difficulty: DifficultyLevel = 'intermediate';
  let estimatedEffort = '3–6 hours';

  if (clamped < 38) {
    difficulty = 'beginner';
    estimatedEffort = '1–3 hours';
  } else if (clamped >= 68) {
    difficulty = 'advanced';
    estimatedEffort = '1–3 days';
  }

  const hasMisleadingGoodFirstIssueLabel = hasGoodFirstIssue && difficulty !== 'beginner';

  return {
    difficulty,
    complexityScore: clamped,
    estimatedEffort,
    signals,
    hasMisleadingGoodFirstIssueLabel,
  };
}
