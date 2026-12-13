import { DifficultyLevel } from './user';

export type ReadinessStatus = 'Ready Now' | 'Ready with Guidance' | 'Preparation Recommended';

export interface DeveloperReadinessAssessment {
  status: ReadinessStatus;
  readinessScore: number;
  dimensions: {
    technicalSkillReadiness: number;
    repositoryFamiliarity: number;
    experienceAlignment: number;
    testingReadiness: number;
  };
  strengths: string[];
  preparationSuggestions: string[];
  missingEvidenceNote?: string;
}

export interface HistoricalIssueEvidence {
  repositoryFullName: string;
  evidenceAvailable: boolean;
  closedIssuesAnalyzed: number;
  issueDiscussionsAnalyzed: number;
  mergedPullRequestsAnalyzed: number;
  recurringSkills: string[];
  recurringModifiedPaths: string[];
  resolutionPatterns: string[];
  discussionInsights: string[];
  changeCategories: Record<string, number>;
  averageResolutionHours: number | null;
  sampleResolvedIssues: Array<{
    number: number;
    title: string;
    htmlUrl: string;
    closedAt: string;
    labels: string[];
    extractedSkills: string[];
    commentCount?: number;
    linkedPrNumber?: number | null;
  }>;
  sampleMergedPrs: Array<{
    number: number;
    title: string;
    htmlUrl: string;
    mergedAt: string;
    changedFiles: string[];
    additions?: number;
    deletions?: number;
    linkedIssueNumbers?: number[];
  }>;
  missingEvidence: string[];
}

export interface MatchWeights {
  skillCompatibility: number;
  complexitySuitability: number;
  interestMatch: number;
  activitySuitability: number;
  experienceCompatibility: number;
}

export interface IssueMatchBreakdown {
  overallScore: number;
  weights: MatchWeights;
  components: {
    skillCompatibility: number;
    complexitySuitability: number;
    interestMatch: number;
    activitySuitability: number;
    experienceCompatibility: number;
  };
  matchingSkills: string[];
  missingSkills: string[];
  requiredSkills: string[];
  estimatedDifficulty: DifficultyLevel;
  estimatedEffort: string;
  readiness: DeveloperReadinessAssessment;
  supportingEvidence: string[];
  explanation: string;
  recommendation: string;
  disclaimer: string;
}

export interface GitHubIssueSummary {
  id: number;
  number: number;
  title: string;
  body: string;
  state: 'open' | 'closed';
  htmlUrl: string;
  repositoryFullName: string;
  repositoryUrl: string;
  labels: string[];
  commentsCount: number;
  createdAt: string;
  updatedAt: string;
  author: {
    login: string;
    avatarUrl: string;
  };
  repositoryLanguage?: string | null;
  repositoryTopics?: string[];
  match?: IssueMatchBreakdown;
  isDemoData?: boolean;
}
