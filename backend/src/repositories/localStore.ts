import {
  AgentConversationRecord,
  ContributionRecord,
  DeveloperAnalysisJobStatus,
  DeveloperProfile,
  LearningPathItem,
  NotificationItem,
  SavedIssueRecord,
  SavedRepositoryRecord,
  UserRecord,
} from '../types/models';

export const localMemoryStore = {
  users: new Map<string, UserRecord>(),
  profiles: new Map<string, DeveloperProfile>(),
  savedRepositories: new Map<string, SavedRepositoryRecord>(),
  savedIssues: new Map<string, SavedIssueRecord>(),
  contributions: new Map<string, ContributionRecord>(),
  learningPaths: new Map<string, LearningPathItem>(),
  notifications: new Map<string, NotificationItem>(),
  agentConversations: new Map<string, AgentConversationRecord>(),
  analysisJobs: new Map<string, DeveloperAnalysisJobStatus>(),
};

export function ensureDemoSeedForUser(uid: string) {
  // Only seed test user profiles when running inside NODE_ENV=test (Vitest)
  if (process.env.NODE_ENV !== 'test') return;

  if (!localMemoryStore.users.has(uid)) {
    const now = new Date().toISOString();
    localMemoryStore.users.set(uid, {
      uid,
      displayName: 'Test Developer',
      email: `${uid}@test.opensourcecompass.dev`,
      avatar: 'https://avatars.githubusercontent.com/u/583231?v=4',
      githubUsername: 'octocat',
      authProvider: 'test',
      createdAt: now,
      updatedAt: now,
    });
  }

  if (!localMemoryStore.profiles.has(uid)) {
    localMemoryStore.profiles.set(uid, {
      uid,
      githubUsername: 'octocat',
      developerLevel: 'intermediate',
      primaryLanguages: ['TypeScript', 'Python'],
      secondaryLanguages: ['JavaScript'],
      programmingLanguages: ['TypeScript', 'JavaScript', 'Python'],
      frameworks: ['React', 'Express', 'Node.js'],
      technologies: ['REST APIs', 'Tailwind CSS', 'Git'],
      databases: ['PostgreSQL', 'Firestore'],
      skills: ['TypeScript', 'React', 'REST APIs', 'Node.js', 'Tailwind CSS', 'Git'],
      confirmedSkills: ['TypeScript', 'React', 'Git'],
      probableSkills: ['Node.js', 'REST APIs'],
      selfReportedSkills: ['TypeScript', 'React', 'Node.js'],
      unknownSkills: ['Docker', 'Kubernetes'],
      skillGaps: ['Testing', 'CI/CD'],
      interests: ['Developer Tools', 'AI', 'Web Platforms', 'Open Source'],
      preferredCategories: ['Developer Tools', 'Frontend', 'AI Tooling'],
      preferredDifficulty: 'intermediate',
      experienceLevel: 'intermediate',
      recommendedDifficulty: 'intermediate',
      inferredSkills: ['TypeScript', 'React', 'Git'],
      declaredSkills: ['TypeScript', 'React', 'Node.js', 'REST APIs', 'Tailwind CSS'],
      projectExperience: [],
      evidence: ['Test seed profile'],
      onboardingCompleted: true,
    });
  }
}
