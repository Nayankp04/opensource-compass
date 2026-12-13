import { Router } from 'express';
import { authController } from '../controllers/authController';
import { optionalAuth, requireAuth } from '../middleware/authMiddleware';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/status', authController.getAuthStatus);
router.get('/github', authController.startGitHubOAuth);
router.get('/github/callback', asyncHandler(authController.handleGitHubCallback));
router.post('/logout', optionalAuth, asyncHandler(authController.logout));
router.get('/me', requireAuth, asyncHandler(authController.me));

export default router;
