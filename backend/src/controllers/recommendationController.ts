import { Request, Response } from 'express';
import { contributionRepository } from '../repositories/contributionRepository';
import { profileRepository } from '../repositories/profileRepository';
import { repositoryService } from '../services/github/repositoryService';
import { issueService } from '../services/github/issueService';
import { recommendationEngine } from '../services/intelligence/recommendationEngine';

export const recommendationController = {
  async getRecommendedRepositories(req: Request, res: Response) {
    const profile = req.user ? await profileRepository.getByUid(req.user.uid) : null;
    const primaryLanguage = profile?.programmingLanguages?.[0];
    const queryTopic = profile?.interests?.[0];

    const result = await repositoryService.searchRepositories({
      query: queryTopic || undefined,
      language: primaryLanguage || undefined,
      minStars: 100,
      activity: 'recent',
      perPage: 12,
    });

    const ranked = result.repositories
      .map((repo) => recommendationEngine.scoreRepository(repo, profile))
      .sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0));

    res.json({
      success: true,
      data: {
        isDemoFallback: result.isDemoFallback,
        repositories: ranked,
      },
    });
  },

  async getRecommendedIssues(req: Request, res: Response) {
    const [profile, contributions] = await Promise.all([
      req.user ? profileRepository.getByUid(req.user.uid) : Promise.resolve(null),
      req.user ? contributionRepository.listContributions(req.user.uid) : Promise.resolve([]),
    ]);
    const previouslyContributedRepos = Array.from(
      new Set(contributions.map((c) => c.repositoryName))
    );
    const primaryLanguage = profile?.programmingLanguages?.[0];

    const result = await issueService.searchIssues({
      language: primaryLanguage || undefined,
      goodFirstIssue: profile?.preferredDifficulty === 'beginner',
      perPage: 12,
    });

    const scored = result.issues
      .map((issue) => ({
        ...issue,
        match: recommendationEngine.scoreIssue(issue, profile, undefined, null, {
          previouslyContributedRepos,
        }),
      }))
      .sort((a, b) => (b.match?.overallScore || 0) - (a.match?.overallScore || 0));

    res.json({
      success: true,
      data: {
        isDemoFallback: result.isDemoFallback,
        issues: scored,
      },
    });
  },

  async calculateMatch(req: Request, res: Response) {
    const [profile, contributions] = await Promise.all([
      req.user ? profileRepository.getByUid(req.user.uid) : Promise.resolve(null),
      req.user ? contributionRepository.listContributions(req.user.uid) : Promise.resolve([]),
    ]);
    const previouslyContributedRepos = Array.from(
      new Set(contributions.map((c) => c.repositoryName))
    );
    const { issue, weights } = req.body;

    const breakdown = recommendationEngine.scoreIssue(
      {
        ...issue,
        state: 'open',
        htmlUrl: `https://github.com/${issue.repositoryFullName}/issues/${issue.number}`,
        repositoryUrl: `https://github.com/${issue.repositoryFullName}`,
        createdAt: issue.updatedAt,
        author: { login: 'contributor', avatarUrl: '' },
      },
      profile,
      weights,
      null,
      { previouslyContributedRepos }
    );

    res.json({
      success: true,
      data: breakdown,
    });
  },
};
