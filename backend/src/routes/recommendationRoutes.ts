import { Router } from 'express';
import { personalizedRecommendationController } from '../controllers/personalizedRecommendationController';
import { requireAuth } from '../middleware/authMiddleware';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/repositories', requireAuth, asyncHandler(personalizedRecommendationController.getRepositories));
router.get('/issues', requireAuth, asyncHandler(personalizedRecommendationController.getIssues));
router.post('/match', requireAuth, asyncHandler(personalizedRecommendationController.matchIssue));
router.get('/explanation', requireAuth, asyncHandler(personalizedRecommendationController.getExplanation));

export default router;
