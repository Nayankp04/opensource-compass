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

export type SavedItemStatus = 'Bookmarked' | 'Reading' | 'In Progress' | 'Completed';

export interface SavedRepositoryRecord {
  documentId: string;
  uid: string;
  repositoryId: number;
  fullName: string;
  description?: string;
  language?: string | null;
  stars?: number;
  repositoryUrl: string;
  notes?: string;
  itemStatus?: SavedItemStatus;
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
  notes?: string;
  itemStatus?: SavedItemStatus;
  createdAt: string;
}

export interface SavedResourceRecord {
  documentId: string;
  uid: string;
  kind: 'learning-resource' | 'implementation-plan';
  title: string;
  repositoryFullName?: string;
  issueNumber?: number;
  url?: string;
  content: string;
  notes?: string;
  itemStatus: SavedItemStatus;
  createdAt: string;
}

export interface LearningRoadmapStage {
  stageNumber: 1 | 2 | 3 | 4;
  levelLabel: string;
  title: string;
  summary: string;
  completed: boolean;
  concepts: string[];
  recommendedRepositories: Array<{
    fullName: string;
    url: string;
    description: string;
    language: string | null;
    usefulPaths: string[];
    prerequisites: string[];
    relationToGoal: string;
  }>;
  documentationLinks: Array<{ label: string; url: string }>;
  youtubeResources: Array<{ title: string; channelOrSource: string; url: string; note: string }>;
  practicalExercises: string[];
  miniProject: string;
  practiceIssues: Array<{
    title: string;
    repositoryName: string;
    issueNumber: number;
    issueUrl: string;
    difficulty: DifficultyLevel;
  }>;
}

export interface StructuredLearningRoadmap {
  documentId?: string;
  uid: string;
  goal: string;
  existingMatchedSkills: string[];
  missingSkills: string[];
  stages: LearningRoadmapStage[];
  generatedAt: string;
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
