import { api } from './api';
import { GitHubRepositorySummary } from '../types/repository';
import { GitHubIssueSummary, IssueMatchBreakdown, MatchWeights } from '../types/issue';

export const recommendationService = {
  async getRecommendedRepositories() {
    const res = await api.get<{
      success: boolean;
      data: { isDemoFallback: boolean; repositories: GitHubRepositorySummary[] };
    }>('/recommendations/repositories');
    return res.data.data;
  },

  async getRecommendedIssues() {
    const res = await api.get<{
      success: boolean;
      data: { isDemoFallback: boolean; issues: GitHubIssueSummary[] };
    }>('/recommendations/issues');
    return res.data.data;
  },

  async calculateMatch(issue: Partial<GitHubIssueSummary>, weights?: MatchWeights) {
    const res = await api.post<{ success: boolean; data: IssueMatchBreakdown }>(
      '/recommendations/match',
      { issue, weights }
    );
    return res.data.data;
  },
};
