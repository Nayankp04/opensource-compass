import {
  AgentConversationRecord,
  ContributionRecord,
  DeveloperAnalysisJobStatus,
  DeveloperProfile,
  LearningPathItem,
  NotificationItem,
  SavedIssueRecord,
  SavedRepositoryRecord,
  SavedResourceRecord,
  StructuredLearningRoadmap,
  UserRecord,
} from '../types/models';

class BoundedMap<K, V> extends Map<K, V> {
  constructor(private readonly maxEntries: number) {
    super();
  }

  set(key: K, value: V): this {
    if (this.has(key)) {
      this.delete(key);
    } else if (this.size >= this.maxEntries) {
      const oldestKey = this.keys().next().value;
      if (oldestKey !== undefined) {
        this.delete(oldestKey);
      }
    }
    return super.set(key, value);
  }
}

export const localMemoryStore = {
  users: new BoundedMap<string, UserRecord>(50_000),
  profiles: new BoundedMap<string, DeveloperProfile>(50_000),
  savedRepositories: new BoundedMap<string, SavedRepositoryRecord>(50_000),
  savedIssues: new BoundedMap<string, SavedIssueRecord>(50_000),
  savedResources: new BoundedMap<string, SavedResourceRecord>(50_000),
  contributions: new BoundedMap<string, ContributionRecord>(50_000),
  learningPaths: new BoundedMap<string, LearningPathItem>(50_000),
  learningRoadmaps: new BoundedMap<string, StructuredLearningRoadmap>(50_000),
  notifications: new BoundedMap<string, NotificationItem>(50_000),
  agentConversations: new BoundedMap<string, AgentConversationRecord>(25_000),
  analysisJobs: new BoundedMap<string, DeveloperAnalysisJobStatus>(50_000),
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
