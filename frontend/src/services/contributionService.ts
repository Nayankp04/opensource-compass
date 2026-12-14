import { api } from './api';
import {
  ContributionEffectivenessSummary,
  ContributionRecord,
  ContributionStatus,
  LearningPathItem,
  SavedIssueRecord,
  SavedItemStatus,
  SavedRepositoryRecord,
  SavedResourceRecord,
  StructuredLearningRoadmap,
} from '../types/contribution';

export const contributionService = {
  async listAll() {
    const res = await api.get<{
      success: boolean;
      data: {
        contributions: ContributionRecord[];
        savedRepositories: SavedRepositoryRecord[];
        savedIssues: SavedIssueRecord[];
        savedResources?: SavedResourceRecord[];
      };
    }>('/contributions');
    return res.data.data;
  },

  async getEffectiveness() {
    const res = await api.get<{
      success: boolean;
      data: ContributionEffectivenessSummary;
    }>('/contributions/effectiveness');
    return res.data.data;
  },

  async createContribution(payload: {
    repositoryName: string;
    issueNumber: number;
    issueTitle: string;
    issueUrl: string;
    pullRequestUrl?: string;
    status: ContributionStatus;
    notes?: string;
    testResultStatus?: 'not-run' | 'passed' | 'failed';
    testPassRate?: number;
    developerFeedback?: {
      rating?: number;
      helpfulness?: string;
      blockers?: string;
    };
  }) {
    const res = await api.post<{ success: boolean; data: ContributionRecord }>(
      '/contributions',
      payload
    );
    return res.data.data;
  },

  async updateContribution(
    id: string,
    patch: {
      status?: ContributionStatus;
      notes?: string;
      pullRequestUrl?: string;
      testResultStatus?: 'not-run' | 'passed' | 'failed';
      testPassRate?: number;
      developerFeedback?: {
        rating?: number;
        helpfulness?: string;
        blockers?: string;
      };
    }
  ) {
    const res = await api.put<{ success: boolean; data: ContributionRecord }>(
      `/contributions/${id}`,
      patch
    );
    return res.data.data;
  },

  async verifyGitHubPr(id: string, pullRequestUrl?: string) {
    const res = await api.post<{ success: boolean; data: ContributionRecord }>(
      `/contributions/${id}/verify-github`,
      pullRequestUrl ? { pullRequestUrl } : {}
    );
    return res.data.data;
  },

  async deleteContribution(id: string) {
    await api.delete(`/contributions/${id}`);
  },

  async saveRepository(payload: {
    repositoryId: number;
    fullName: string;
    description?: string;
    language?: string | null;
    stars?: number;
    repositoryUrl: string;
  }) {
    const res = await api.post<{ success: boolean; data: SavedRepositoryRecord }>(
      '/contributions/saved-repositories',
      payload
    );
    return res.data.data;
  },

  async removeSavedRepository(id: string) {
    await api.delete(`/contributions/saved-repositories/${id}`);
  },

  async saveIssue(payload: {
    issueId: number;
    issueNumber: number;
    repositoryName: string;
    issueTitle: string;
    issueUrl: string;
    requiredSkills: string[];
    matchScore: number;
    status?: ContributionStatus;
  }) {
    const res = await api.post<{ success: boolean; data: SavedIssueRecord }>(
      '/contributions/saved-issues',
      payload
    );
    return res.data.data;
  },

  async removeSavedIssue(id: string) {
    await api.delete(`/contributions/saved-issues/${id}`);
  },

  async updateSavedRepository(id: string, patch: { notes?: string; itemStatus?: SavedItemStatus }) {
    const res = await api.patch<{ success: boolean; data: SavedRepositoryRecord }>(
      `/contributions/saved-repositories/${id}`,
      patch
    );
    return res.data.data;
  },

  async updateSavedIssue(id: string, patch: { notes?: string; itemStatus?: SavedItemStatus }) {
    const res = await api.patch<{ success: boolean; data: SavedIssueRecord }>(
      `/contributions/saved-issues/${id}`,
      patch
    );
    return res.data.data;
  },

  async saveResource(payload: {
    kind: 'learning-resource' | 'implementation-plan';
    title: string;
    repositoryFullName?: string;
    issueNumber?: number;
    url?: string;
    content: string;
    notes?: string;
    itemStatus?: SavedItemStatus;
  }) {
    const res = await api.post<{ success: boolean; data: SavedResourceRecord }>(
      '/contributions/saved-resources',
      payload
    );
    return res.data.data;
  },

  async updateSavedResource(id: string, patch: { notes?: string; itemStatus?: SavedItemStatus }) {
    const res = await api.patch<{ success: boolean; data: SavedResourceRecord }>(
      `/contributions/saved-resources/${id}`,
      patch
    );
    return res.data.data;
  },

  async removeSavedResource(id: string) {
    await api.delete(`/contributions/saved-resources/${id}`);
  },

  async getLearningRecommendations() {
    const res = await api.get<{ success: boolean; data: LearningPathItem[] }>(
      '/learning/recommendations'
    );
    return res.data.data;
  },

  async generateLearningPath() {
    const res = await api.post<{ success: boolean; data: LearningPathItem[] }>(
      '/learning/generate'
    );
    return res.data.data;
  },

  async updateLearningProgress(id: string, progress: number) {
    const res = await api.put<{ success: boolean; data: LearningPathItem }>(
      `/learning/${id}/progress`,
      { progress }
    );
    return res.data.data;
  },

  async getLearningRoadmap() {
    const res = await api.get<{ success: boolean; data: StructuredLearningRoadmap }>(
      '/learning/roadmap'
    );
    return res.data.data;
  },

  async generateLearningRoadmap(goal: string) {
    const res = await api.post<{ success: boolean; data: StructuredLearningRoadmap }>(
      '/learning/roadmap',
      { goal }
    );
    return res.data.data;
  },

  async toggleRoadmapStage(stageNumber: number, completed: boolean) {
    const res = await api.patch<{ success: boolean; data: StructuredLearningRoadmap }>(
      `/learning/roadmap/stage/${stageNumber}`,
      { completed }
    );
    return res.data.data;
  },
};
