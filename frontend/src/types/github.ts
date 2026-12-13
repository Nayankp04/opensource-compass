export interface GitHubUserSummary {
  login: string;
  name: string | null;
  avatarUrl: string;
  bio: string | null;
  htmlUrl: string;
  publicRepos: number;
  followers: number;
  following: number;
  location: string | null;
  company: string | null;
  createdAt: string;
  isDemoData?: boolean;
}

export interface ProfileAnalysisResult {
  githubUser: GitHubUserSummary;
  languageDistribution: Array<{ language: string; bytes: number; percentage: number }>;
  skillCategories: Array<{ category: string; skills: string[] }>;
  suggestedSkillsToImprove: string[];
  evidenceNote: string;
}
