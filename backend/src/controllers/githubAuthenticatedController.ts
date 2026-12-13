import { Request, Response } from 'express';
import { userRepository } from '../repositories/userRepository';
import { githubContributionService } from '../services/github/githubContributionService';
import { githubProfileService } from '../services/github/githubProfileService';
import { githubRepositoryService } from '../services/github/githubRepositoryService';

export const githubAuthenticatedController = {
  async getProfile(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }
    const user = await userRepository.getByUid(req.user.uid);
    const username = user?.githubUsername || req.user.githubUsername;
    if (!username) {
      return res.status(400).json({
        success: false,
        message: 'No GitHub username associated with this session.',
      });
    }
    const profile = await githubProfileService.getAuthenticatedOrPublicProfile({
      uid: req.user.uid,
      username,
    });
    return res.json({ success: true, data: profile });
  },

  async getRepositories(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }
    const user = await userRepository.getByUid(req.user.uid);
    const username = user?.githubUsername || req.user.githubUsername;
    if (!username) {
      return res.status(400).json({
        success: false,
        message: 'No GitHub username associated with this session.',
      });
    }
    const analysis = await githubRepositoryService.analyzeUserRepositories({
      uid: req.user.uid,
      username,
    });
    return res.json({ success: true, data: analysis });
  },

  async getContributions(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }
    const user = await userRepository.getByUid(req.user.uid);
    const username = user?.githubUsername || req.user.githubUsername;
    if (!username) {
      return res.status(400).json({
        success: false,
        message: 'No GitHub username associated with this session.',
      });
    }
    const evidence = await githubContributionService.analyzeUserContributions({
      uid: req.user.uid,
      username,
    });
    return res.json({ success: true, data: evidence });
  },
};
