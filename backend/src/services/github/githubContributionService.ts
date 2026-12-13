import { ContributionEvidenceSummary } from '../../types/models';
import { githubApiService, githubGraphql } from './githubApiService';
import { githubOAuthService } from './githubOAuthService';

interface GraphqlContributionResponse {
  user?: {
    contributionsCollection?: {
      totalCommitContributions: number;
      totalPullRequestContributions: number;
      totalPullRequestReviewContributions: number;
      totalIssueContributions: number;
      commitContributionsByRepository?: Array<{
        repository: { nameWithOwner: string; isPrivate: boolean };
      }>;
    };
  };
}

export const githubContributionService = {
  async analyzeUserContributions(params: {
    uid?: string;
    username: string;
    commitsSampledFromRepos?: number;
  }): Promise<ContributionEvidenceSummary> {
    const userToken = params.uid ? githubOAuthService.getGitHubToken(params.uid) : null;
    const unavailableNotes: string[] = [];

    let pullRequestsCreated: number | 'unavailable' = 'unavailable';
    let pullRequestsMerged: number | 'unavailable' = 'unavailable';
    let issuesCreated: number | 'unavailable' = 'unavailable';
    let issuesParticipated: number | 'unavailable' = 'unavailable';
    let codeReviews: number | 'unavailable' = 'unavailable';
    let commitsAnalyzed = params.commitsSampledFromRepos || 0;
    const externalRepos = new Set<string>();
    const activeRepos = new Set<string>();

    // 1. Try GraphQL contributionsCollection when an authenticated token is present
    if (userToken) {
      try {
        const gql = await githubGraphql<GraphqlContributionResponse>(
          `query($login: String!) {
            user(login: $login) {
              contributionsCollection {
                totalCommitContributions
                totalPullRequestContributions
                totalPullRequestReviewContributions
                totalIssueContributions
                commitContributionsByRepository(maxRepositories: 15) {
                  repository { nameWithOwner isPrivate }
                }
              }
            }
          }`,
          { login: params.username },
          userToken
        );

        const col = gql.user?.contributionsCollection;
        if (col) {
          commitsAnalyzed = Math.max(commitsAnalyzed, col.totalCommitContributions || 0);
          pullRequestsCreated = col.totalPullRequestContributions;
          codeReviews = col.totalPullRequestReviewContributions;
          issuesCreated = col.totalIssueContributions;
          for (const entry of col.commitContributionsByRepository || []) {
            if (!entry.repository.isPrivate) {
              activeRepos.add(entry.repository.nameWithOwner);
            }
          }
        }
      } catch {
        unavailableNotes.push(
          'GitHub GraphQL contribution collection could not be fetched; falling back to REST search evidence.'
        );
      }
    } else {
      unavailableNotes.push(
        'GitHub GraphQL contribution counts require an active GitHub OAuth token; private contribution totals are unavailable.'
      );
    }

    // 2. REST Search API for verified public PRs, merged PRs, issues, and reviews
    const extractRepoName = (item: Record<string, any>): string | null => {
      const m = String(item.repository_url || '').match(/repos\/([^/]+\/[^/]+)$/);
      return m ? m[1] : null;
    };

    const [prsCreatedRes, prsMergedRes, issuesCreatedRes, issuesInvolvedRes, reviewsRes] =
      await Promise.allSettled([
        githubApiService.searchGitHubIssuesAndPrs(
          `author:${params.username} is:pr is:public`,
          1,
          15,
          userToken
        ),
        githubApiService.searchGitHubIssuesAndPrs(
          `author:${params.username} is:pr is:merged is:public`,
          1,
          15,
          userToken
        ),
        githubApiService.searchGitHubIssuesAndPrs(
          `author:${params.username} is:issue is:public`,
          1,
          15,
          userToken
        ),
        githubApiService.searchGitHubIssuesAndPrs(
          `involves:${params.username} is:issue is:public`,
          1,
          15,
          userToken
        ),
        githubApiService.searchGitHubIssuesAndPrs(
          `reviewed-by:${params.username} is:pr is:public`,
          1,
          10,
          userToken
        ),
      ]);

    if (prsCreatedRes.status === 'fulfilled') {
      const incomplete = Boolean((prsCreatedRes.value as { incomplete_results?: boolean }).incomplete_results);
      if (
        !incomplete &&
        typeof prsCreatedRes.value.total_count === 'number' &&
        pullRequestsCreated === 'unavailable'
      ) {
        pullRequestsCreated = prsCreatedRes.value.total_count;
      } else if (incomplete && pullRequestsCreated === 'unavailable') {
        unavailableNotes.push(
          'Public pull request creation count could not be completely verified from GitHub Search API.',
        );
      }
      for (const item of prsCreatedRes.value.items || []) {
        const repoName = extractRepoName(item);
        if (repoName) {
          activeRepos.add(repoName);
          if (!repoName.toLowerCase().startsWith(`${params.username.toLowerCase()}/`)) {
            externalRepos.add(repoName);
          }
        }
      }
    } else {
      unavailableNotes.push('Public pull request creation count unavailable from GitHub Search API.');
    }

    if (prsMergedRes.status === 'fulfilled') {
      const incomplete = Boolean((prsMergedRes.value as { incomplete_results?: boolean }).incomplete_results);
      if (!incomplete && typeof prsMergedRes.value.total_count === 'number') {
        pullRequestsMerged = prsMergedRes.value.total_count;
      } else {
        unavailableNotes.push(
          'Merged pull request count could not be completely verified from GitHub Search API.',
        );
      }
      for (const item of prsMergedRes.value.items || []) {
        const repoName = extractRepoName(item);
        if (repoName && !repoName.toLowerCase().startsWith(`${params.username.toLowerCase()}/`)) {
          externalRepos.add(repoName);
        }
      }
    } else {
      unavailableNotes.push('Merged pull request count unavailable from GitHub Search API.');
    }

    if (issuesCreatedRes.status === 'fulfilled') {
      const incomplete = Boolean(
        (issuesCreatedRes.value as { incomplete_results?: boolean }).incomplete_results,
      );
      if (
        !incomplete &&
        typeof issuesCreatedRes.value.total_count === 'number' &&
        issuesCreated === 'unavailable'
      ) {
        issuesCreated = issuesCreatedRes.value.total_count;
      }
    } else if (issuesCreated === 'unavailable') {
      unavailableNotes.push('Issue creation count unavailable from GitHub Search API.');
    }

    if (issuesInvolvedRes.status === 'fulfilled') {
      const incomplete = Boolean(
        (issuesInvolvedRes.value as { incomplete_results?: boolean }).incomplete_results,
      );
      if (!incomplete && typeof issuesInvolvedRes.value.total_count === 'number') {
        issuesParticipated = issuesInvolvedRes.value.total_count;
      } else {
        unavailableNotes.push('Issue participation count unavailable from GitHub Search API.');
      }
    } else {
      unavailableNotes.push('Issue participation count unavailable from GitHub Search API.');
    }

    if (reviewsRes.status === 'fulfilled') {
      const incomplete = Boolean(
        (reviewsRes.value as { incomplete_results?: boolean }).incomplete_results,
      );
      if (
        !incomplete &&
        typeof reviewsRes.value.total_count === 'number' &&
        codeReviews === 'unavailable'
      ) {
        codeReviews = reviewsRes.value.total_count;
      }
    } else if (codeReviews === 'unavailable') {
      unavailableNotes.push('Pull request review count unavailable from GitHub Search API.');
    }

    return {
      commitsAnalyzed,
      pullRequestsCreated,
      pullRequestsMerged,
      issuesCreated,
      issuesParticipated,
      codeReviews,
      externalReposContributed: Array.from(externalRepos).slice(0, 12),
      recentlyActiveRepositories: Array.from(activeRepos).slice(0, 12),
      unavailableNotes: Array.from(new Set(unavailableNotes)),
    };
  },
};
