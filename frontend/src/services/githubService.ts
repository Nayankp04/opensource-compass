import { api } from './api';
import { GitHubUserSummary } from '../types/github';
import { GitHubRepositorySummary } from '../types/repository';
import { GitHubIssueSummary } from '../types/issue';
import { ContributionEvidenceSummary } from '../types/user';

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

  async getContributions() {
    const res = await api.get<{ success: boolean; data: ContributionEvidenceSummary }>(
      '/github/contributions'
    );
    return res.data.data;
  },

  async analyzeRepositoryUrl(url: string) {
    const res = await api.post<{
      success: boolean;
      data: {
        repository: GitHubRepositorySummary;
        issues: GitHubIssueSummary[];
      };
    }>('/github/analyze-url', { url });
    return res.data.data;
  },

  async getRepositoryIntelligence(url: string) {
    const res = await api.post<{
      success: boolean;
      data: {
        repository: GitHubRepositorySummary;
        observedFacts: {
          daysSinceLastPush: number;
          archived: boolean;
          hasReadme: boolean;
          readmeLengthChars: number;
          hasContributingGuide: boolean;
          hasCodeOfConduct: boolean;
          hasIssueTemplates: boolean;
          hasCiWorkflows: boolean;
          ciWorkflowFiles: string[];
          hasTestsDirectoryOrFiles: boolean;
          testFilesDetectedCount: number;
          sampleTestFiles: string[];
          hasDocsDirectory: boolean;
          totalTreeFilesSampled: number;
          topLevelFolders: string[];
          manifestDetected: string | null;
          detectedScripts: Record<string, string>;
          topDependencies: string[];
          openIssuesSampled: number;
          openIssuesWithDetailedBody: number;
          openIssuesWithGoodFirstOrHelpWanted: number;
        };
        estimatedAssessments: {
          complexity: 'beginner' | 'intermediate' | 'advanced';
          contributorFriendliness: 'High' | 'Moderate' | 'Needs Onboarding Docs';
          transparentRubric: {
            totalPoints: number;
            maxPoints: number;
            criteria: Array<{ label: string; points: number; maxPoints: number; basis: string }>;
          };
          strengths: string[];
          weaknesses: string[];
          maintenanceConcerns: string[];
          documentationGaps: string[];
          contributionOpportunities: Array<{
            title: string;
            difficulty: 'beginner' | 'intermediate' | 'advanced';
            reason: string;
          }>;
        };
      };
    }>('/github/repository-intelligence', { url });
    return res.data.data;
  },

  async getTestingGuide(url: string) {
    const res = await api.post<{
      success: boolean;
      data: {
        repositoryFullName: string;
        detectedEcosystem: string;
        verifiedManifests: string[];
        ciWorkflowsDetected: string[];
        verifiedCommands: Array<{
          command: string;
          purpose: string;
          verifiedInFile: string;
        }>;
        testFilesSample: string[];
        environmentPrerequisites: string[];
        executionSafetyNotice: string;
      };
    }>('/github/testing-guide', { url });
    return res.data.data;
  },
};
