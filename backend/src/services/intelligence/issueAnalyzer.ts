import { GitHubIssueSummary } from '../../types/models';
import { estimateIssueComplexity } from './complexityAnalyzer';
import { extractSkillsFromText } from './skillExtractor';

export interface AnalyzedIssueRequirements {
  requiredSkills: string[];
  estimatedDifficulty: 'beginner' | 'intermediate' | 'advanced';
  complexityScore: number;
  estimatedEffort: string;
  signals: string[];
  hasMisleadingGoodFirstIssueLabel?: boolean;
}

export function analyzeIssueRequirements(issue: Pick<
  GitHubIssueSummary,
  'title' | 'body' | 'labels' | 'commentsCount' | 'repositoryLanguage' | 'repositoryTopics'
>): AnalyzedIssueRequirements {
  const combined = [
    issue.title,
    issue.body,
    issue.labels.join(' '),
    issue.repositoryLanguage || '',
    (issue.repositoryTopics || []).join(' '),
  ].join(' ');

  const extracted = extractSkillsFromText(combined);
  const required = new Set<string>(extracted.allSkills);

  if (issue.repositoryLanguage) {
    required.add(issue.repositoryLanguage);
  }

  if (required.size === 0) {
    required.add('Git');
    required.add('Debugging');
  }

  const complexity = estimateIssueComplexity({
    title: issue.title,
    body: issue.body || '',
    labels: issue.labels || [],
    commentsCount: issue.commentsCount || 0,
  });

  return {
    requiredSkills: Array.from(required),
    estimatedDifficulty: complexity.difficulty,
    complexityScore: complexity.complexityScore,
    estimatedEffort: complexity.estimatedEffort,
    signals: complexity.signals,
    hasMisleadingGoodFirstIssueLabel: complexity.hasMisleadingGoodFirstIssueLabel,
  };
}
