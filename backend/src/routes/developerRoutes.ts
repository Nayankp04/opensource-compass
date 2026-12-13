import { Router } from 'express';
import { developerController } from '../controllers/developerController';
import { requireAuth } from '../middleware/authMiddleware';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/profile', requireAuth, asyncHandler(developerController.getProfile));
router.post('/analyze', requireAuth, asyncHandler(developerController.analyze));
router.get('/analysis-status', requireAuth, asyncHandler(developerController.getAnalysisStatus));
router.patch('/preferences', requireAuth, asyncHandler(developerController.updatePreferences));

export default router;
