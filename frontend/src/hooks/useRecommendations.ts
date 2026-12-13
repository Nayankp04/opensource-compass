import { useCallback, useState } from 'react';
import { recommendationService } from '../services/recommendationService';
import { GitHubRepositorySummary } from '../types/repository';
import { GitHubIssueSummary } from '../types/issue';
import { extractErrorMessage } from '../services/api';

export function useRecommendations() {
  const [repositories, setRepositories] = useState<GitHubRepositorySummary[]>([]);
  const [issues, setIssues] = useState<GitHubIssueSummary[]>([]);
  const [isDemoFallback, setIsDemoFallback] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRecommendations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [repoRes, issueRes] = await Promise.all([
        recommendationService.getRecommendedRepositories(),
        recommendationService.getRecommendedIssues(),
      ]);
      setRepositories(repoRes.repositories);
      setIssues(issueRes.issues);
      setIsDemoFallback(repoRes.isDemoFallback || issueRes.isDemoFallback);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load recommendations'));
    } finally {
      setLoading(false);
    }
  }, []);

  return { repositories, issues, isDemoFallback, loading, error, loadRecommendations };
}
