import { Router } from 'express';
import { profileController } from '../controllers/profileController';
import { requireAuth } from '../middleware/authMiddleware';
import { validateBody } from '../middleware/validationMiddleware';
import { asyncHandler } from '../utils/asyncHandler';
import { analyzeProfileSchema, updateProfileSchema } from '../validators/profileSchema';

const router = Router();

router.get('/', requireAuth, asyncHandler(profileController.getProfile));
router.put('/', requireAuth, validateBody(updateProfileSchema), asyncHandler(profileController.updateProfile));
router.post('/analyze', requireAuth, validateBody(analyzeProfileSchema), asyncHandler(profileController.analyzeProfile));

export default router;
