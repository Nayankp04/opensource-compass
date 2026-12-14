import { Router } from 'express';
import { githubAuthenticatedController } from '../controllers/githubAuthenticatedController';
import { githubController } from '../controllers/githubController';
import { optionalAuth, requireAuth } from '../middleware/authMiddleware';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/profile', requireAuth, asyncHandler(githubAuthenticatedController.getProfile));
router.get('/repositories', requireAuth, asyncHandler(githubAuthenticatedController.getRepositories));
router.get('/contributions', requireAuth, asyncHandler(githubAuthenticatedController.getContributions));
router.get('/profile/:username', asyncHandler(githubController.getProfile));
router.get('/repositories/:username', asyncHandler(githubController.getUserRepositories));
router.get('/search/repositories', optionalAuth, asyncHandler(githubController.searchRepositories));
router.get('/search/issues', optionalAuth, asyncHandler(githubController.searchIssues));
router.get('/repository/:owner/:repo', optionalAuth, asyncHandler(githubController.getRepository));
router.get('/issues/:owner/:repo', optionalAuth, asyncHandler(githubController.getRepositoryIssues));
router.get('/issues/:owner/:repo/:issueNumber', optionalAuth, asyncHandler(githubController.getIssueDetails));
router.get('/pull-requests/:owner/:repo', asyncHandler(githubController.getPullRequests));
router.get('/tree/:owner/:repo', asyncHandler(githubController.getRepositoryTree));
router.get('/file/:owner/:repo', asyncHandler(githubController.getRepositoryFile));
router.get('/historical-intelligence/:owner/:repo', asyncHandler(githubController.getHistoricalIntelligence));
router.post('/analyze-url', optionalAuth, asyncHandler(githubController.analyzeRepositoryUrl));
router.post('/repository-intelligence', optionalAuth, asyncHandler(githubController.getRepositoryQualityIntelligence));
router.post('/testing-guide', optionalAuth, asyncHandler(githubController.getRepositoryTestingGuide));

export default router;
