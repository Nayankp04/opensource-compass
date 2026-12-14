import { Router } from 'express';
import { learningController } from '../controllers/learningController';
import { requireAuth } from '../middleware/authMiddleware';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.use(requireAuth);

router.get('/recommendations', asyncHandler(learningController.getRecommendations));
router.post('/generate', asyncHandler(learningController.generate));
router.put('/:id/progress', asyncHandler(learningController.updateProgress));

router.get('/roadmap', asyncHandler(learningController.getRoadmap));
router.post('/roadmap', asyncHandler(learningController.generateRoadmap));
router.patch('/roadmap/stage/:stageNumber', asyncHandler(learningController.toggleRoadmapStage));

export default router;
