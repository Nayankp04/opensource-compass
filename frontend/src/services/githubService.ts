import { api } from './api';
import { GitHubUserSummary } from '../types/github';
import { GitHubRepositorySummary } from '../types/repository';
import { GitHubIssueSummary } from '../types/issue';

export const githubService = {
  async getProfile(username: string) {
    const res = await api.get<{ success: boolean; data: GitHubUserSummary }>(
      `/github/profile/${encodeURIComponent(username)}`
    );
    return res.data.data;
  },

  async getUserRepositories(username: string) {
    const res = await api.get<{ success: boolean; data: GitHubRepositorySummary[] }>(
      `/github/repositories/${encodeURIComponent(username)}`
    );
    return res.data.data;
  },

  async searchRepositories(params: {
    q?: string;
    language?: string;
    difficulty?: string;
    topic?: string;
    minStars?: number;
    category?: string;
    activity?: 'active' | 'recent' | 'any';
    page?: number;
    perPage?: number;
  }) {
    const res = await api.get<{
      success: boolean;
      data: { totalCount: number; isDemoFallback: boolean; repositories: GitHubRepositorySummary[] };
    }>('/github/search/repositories', { params });
    return res.data.data;
  },

  async getRepositoryDetails(owner: string, repo: string) {
    const res = await api.get<{
      success: boolean;
      data: {
        repository: GitHubRepositorySummary;
        readme: string;
        contributors?: Array<{
          login: string;
          avatarUrl: string;
          contributions: number;
          htmlUrl: string;
        }>;
        recentPullRequests: Array<{
          id: number;
          number: number;
          title: string;
          state: string;
          mergedAt: string | null;
          htmlUrl: string;
          user: string;
          createdAt: string;
        }>;
      };
    }>(`/github/repository/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`);
    return res.data.data;
  },

  async getRepositoryIssues(
    owner: string,
    repo: string,
    params: { state?: 'open' | 'closed' | 'all'; labels?: string; page?: number; perPage?: number } = {}
  ) {
    const res = await api.get<{ success: boolean; data: GitHubIssueSummary[] }>(
      `/github/issues/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      { params }
    );
    return res.data.data;
  },

  async searchIssues(params: {
    q?: string;
    language?: string;
    difficulty?: string;
    repository?: string;
    label?: string;
    goodFirstIssue?: boolean;
    helpWanted?: boolean;
    requiredSkill?: string;
    page?: number;
    perPage?: number;
  }) {
    const res = await api.get<{
      success: boolean;
      data: { totalCount: number; isDemoFallback: boolean; issues: GitHubIssueSummary[] };
    }>('/github/search/issues', { params });
    return res.data.data;
  },

  async getIssueDetails(owner: string, repo: string, issueNumber: number) {
    const res = await api.get<{
      success: boolean;
      data: {
        issue: GitHubIssueSummary;
        comments: Array<{ id: number; author: string; avatarUrl: string; body: string; createdAt: string }>;
        relatedMergedPullRequests: Array<{
          id: number;
          number: number;
          title: string;
          htmlUrl: string;
          changedFiles?: string[];
        }>;
        historicalEvidence?: import('../types/issue').HistoricalIssueEvidence | null;
      };
    }>(`/github/issues/${owner}/${repo}/${issueNumber}`);
    return res.data.data;
  },

  async getHistoricalIntelligence(owner: string, repo: string) {
    const res = await api.get<{
      success: boolean;
      data: import('../types/issue').HistoricalIssueEvidence;
    }>(`/github/historical-intelligence/${owner}/${repo}`);
    return res.data.data;
  },

  async getRepositoryTree(owner: string, repo: string, branch?: string) {
    const res = await api.get<{
      success: boolean;
      data: {
        branch: string;
        truncated: boolean;
        files: Array<{ path: string; type: string; size?: number }>;
      };
    }>(`/github/tree/${owner}/${repo}`, { params: branch ? { branch } : undefined });
    return res.data.data;
  },

  async getRepositoryFile(owner: string, repo: string, path: string, branch?: string) {
    const res = await api.get<{ success: boolean; data: { path: string; content: string } }>(
      `/github/file/${owner}/${repo}`,
      { params: { path, ...(branch ? { branch } : {}) } }
    );
    return res.data.data;
  },
};
