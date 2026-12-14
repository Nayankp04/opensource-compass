export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';
export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';

export interface UserRecord {
  uid: string;
  githubId?: number;
  displayName: string;
  email: string;
  emailVerified?: boolean;
  avatar: string;
  githubUsername: string;
  githubProfileUrl?: string;
  authProvider?: 'github' | 'test';
  grantedScopes?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ProjectExperienceItem {
  repositoryName: string;
  language: string | null;
  complexity: DifficultyLevel;
  projectType: string;
  summary: string;
  stars: number;
  forks: number;
  recentCommitCount: number;
}

export interface ContributionEvidenceSummary {
  commitsAnalyzed: number;
  pullRequestsCreated: number | 'unavailable';
  pullRequestsMerged: number | 'unavailable';
  issuesCreated: number | 'unavailable';
  issuesParticipated: number | 'unavailable';
  codeReviews: number | 'unavailable';
  externalReposContributed: string[];
  recentlyActiveRepositories: string[];
  unavailableNotes: string[];
}

export type AnalysisStage =
  | 'connecting_github'
  | 'fetching_profile'
  | 'analyzing_repositories'
  | 'running_groq_intelligence'
  | 'discovering_recommendations'
  | 'completed'
  | 'failed';

export interface DeveloperAnalysisJobStatus {
  uid: string;
  githubUsername: string;
  status: 'idle' | 'running' | 'completed' | 'failed';
  stage: AnalysisStage;
  stageMessage: string;
  stagesCompleted: AnalysisStage[];
  startedAt?: string;
  completedAt?: string;
  error?: string;
}

export interface DeveloperProfile {
  uid: string;
  githubUsername?: string;
  developerLevel?: string;
  primaryLanguages?: string[];
  secondaryLanguages?: string[];
  programmingLanguages: string[];
  frameworks: string[];
  technologies?: string[];
  databases: string[];
  skills: string[];
  confirmedSkills?: string[];
  probableSkills?: string[];
  selfReportedSkills?: string[];
  unknownSkills?: string[];
  skillGaps?: string[];
  interests: string[];
  learningGoals?: string[];
  preferredCategories: string[];
  preferredDifficulty: DifficultyLevel;
  experienceLevel: ExperienceLevel;
  recommendedDifficulty?: string;
  inferredSkills: string[];
  declaredSkills: string[];
  projectExperience?: ProjectExperienceItem[];
  contributionExperience?: ContributionEvidenceSummary;
  analysisConfidence?: Record<string, number>;
  evidence: string[];
  unavailableData?: string[];
  aiSummary?: string;
  observedEvidence?: {
    repoCount: number;
    languageBytes: Record<string, number>;
    topTopics: string[];
    analyzedRepositories: string[];
    note: string;
  };
  profileLastAnalyzedAt?: string;
  sourceDataTimestamp?: string;
  profileVersion?: number;
  analysisStatus?: 'idle' | 'running' | 'completed' | 'failed';
  onboardingCompleted?: boolean;
}
