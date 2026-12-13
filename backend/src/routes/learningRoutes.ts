import { Router } from 'express';
import { learningController } from '../controllers/learningController';
import { requireAuth } from '../middleware/authMiddleware';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.use(requireAuth);

router.get('/recommendations', asyncHandler(learningController.getRecommendations));
router.post('/generate', asyncHandler(learningController.generate));
router.put('/:id/progress', asyncHandler(learningController.updateProgress));

export default router;
