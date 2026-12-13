import { DifficultyLevel } from './user';

export type ContributionStatus =
  | 'Saved'
  | 'Planned'
  | 'In Progress'
  | 'PR Submitted'
  | 'Merged'
  | 'Closed'
  | 'Abandoned';

export interface ContributionRecord {
  documentId: string;
  uid: string;
  repositoryName: string;
  issueNumber: number;
  issueTitle: string;
  issueUrl: string;
  pullRequestUrl?: string;
  status: ContributionStatus;
  notes: string;
  verificationSource: 'manual' | 'github-verified';
  githubVerifiedAt?: string;
  githubPrState?: 'open' | 'closed' | 'merged' | 'unverified';
  githubVerificationNote?: string;
  testResultStatus?: 'not-run' | 'passed' | 'failed';
  testPassRate?: number;
  developerFeedback?: {
    rating?: number;
    helpfulness?: string;
    blockers?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ContributionEffectivenessSummary {
  totalAttempted: number;
  manualCount: number;
  githubVerifiedCount: number;
  prsSubmitted: number;
  manualPrsSubmitted: number;
  githubVerifiedOpenPrs: number;
  githubVerifiedClosedPrs: number;
  prsVerifiedMerged: number;
  mergeRateVerified: number | null;
  avgTestPassRate: number | null;
  testsPassedCount: number;
  testsFailedCount: number;
  feedbackCount: number;
  avgFeedbackRating: number | null;
  statusBreakdown: Record<ContributionStatus, number>;
  evidenceNote: string;
}

export interface SavedRepositoryRecord {
  documentId: string;
  uid: string;
  repositoryId: number;
  fullName: string;
  description?: string;
  language?: string | null;
  stars?: number;
  repositoryUrl: string;
  createdAt: string;
}

export interface SavedIssueRecord {
  documentId: string;
  uid: string;
  issueId: number;
  issueNumber: number;
  repositoryName: string;
  issueTitle: string;
  issueUrl: string;
  requiredSkills: string[];
  matchScore: number;
  status: ContributionStatus;
  createdAt: string;
}

export interface LearningPathItem {
  documentId: string;
  uid: string;
  skillName: string;
  priority: 'high' | 'medium' | 'low';
  level: DifficultyLevel;
  reasonToLearn: string;
  suggestedTopics: string[];
  relatedIssues: Array<{
    title: string;
    repositoryName: string;
    issueUrl: string;
  }>;
  progress: number;
  resources: string[];
}
