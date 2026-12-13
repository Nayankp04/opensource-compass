import { Router } from 'express';
import { ragExtendedController } from '../controllers/ragExtendedController';
import { requireAuth } from '../middleware/authMiddleware';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.post('/index-repository', requireAuth, asyncHandler(ragExtendedController.indexRepository));
router.get('/indexes', requireAuth, asyncHandler(ragExtendedController.listIndexes));
router.get('/index-status', requireAuth, asyncHandler(ragExtendedController.getIndexStatus));
router.delete('/index/:repositoryId', requireAuth, asyncHandler(ragExtendedController.clearIndex));
router.post('/search', requireAuth, asyncHandler(ragExtendedController.search));
router.post('/query', requireAuth, asyncHandler(ragExtendedController.search));

export default router;
