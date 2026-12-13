import { DeveloperReadinessAssessment } from './issue';
import { DifficultyLevel } from './user';

export interface RepositoryRecommendationDetails {
  overallScore: number;
  matchingSkills: string[];
  missingSkills: string[];
  estimatedComplexity: DifficultyLevel;
  readiness: DeveloperReadinessAssessment;
  supportingEvidence: string[];
  explanation: string;
  disclaimer: string;
}

export interface GitHubRepositorySummary {
  id: number;
  name: string;
  fullName: string;
  owner: {
    login: string;
    avatarUrl: string;
  };
  description: string | null;
  htmlUrl: string;
  language: string | null;
  languages?: Record<string, number>;
  stargazersCount: number;
  forksCount: number;
  openIssuesCount: number;
  topics: string[];
  updatedAt: string;
  pushedAt: string;
  defaultBranch: string;
  license?: string | null;
  matchScore?: number;
  matchingSkills?: string[];
  recommendationDetails?: RepositoryRecommendationDetails;
  isDemoData?: boolean;
}
