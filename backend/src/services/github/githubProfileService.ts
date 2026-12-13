import { GitHubUserSummary } from '../../types/models';
import { githubApiService } from './githubApiService';
import { githubOAuthService } from './githubOAuthService';
import { mapGitHubUser } from './repositoryService';

export const githubProfileService = {
  async getAuthenticatedOrPublicProfile(params: {
    uid?: string;
    username?: string;
  }): Promise<GitHubUserSummary> {
    const userToken = params.uid ? githubOAuthService.getGitHubToken(params.uid) : null;

    if (userToken && !params.username) {
      const raw = await githubApiService.getAuthenticatedUser(userToken);
      return mapGitHubUser(raw, false);
    }

    const target = params.username || 'octocat';
    const raw = await githubApiService.getUser(target, userToken);
    return mapGitHubUser(raw, false);
  },
};
