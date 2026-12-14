import { Router } from 'express';
import { contributionController } from '../controllers/contributionController';
import { requireAuth } from '../middleware/authMiddleware';
import { validateBody } from '../middleware/validationMiddleware';
import { asyncHandler } from '../utils/asyncHandler';
import {
  contributionCreateSchema,
  contributionUpdateSchema,
  savedItemPatchSchema,
  saveIssueSchema,
  saveRepoSchema,
  saveResourceSchema,
} from '../validators/issueSchema';

const router = Router();

router.use(requireAuth);

router.get('/', asyncHandler(contributionController.list));
router.get('/effectiveness', asyncHandler(contributionController.getEffectiveness));
router.post('/', validateBody(contributionCreateSchema), asyncHandler(contributionController.create));
router.put('/:id', validateBody(contributionUpdateSchema), asyncHandler(contributionController.update));
router.post('/:id/verify-github', asyncHandler(contributionController.verifyGitHubPr));
router.delete('/:id', asyncHandler(contributionController.remove));

router.post('/saved-repositories', validateBody(saveRepoSchema), asyncHandler(contributionController.saveRepository));
router.patch('/saved-repositories/:id', validateBody(savedItemPatchSchema), asyncHandler(contributionController.updateSavedRepository));
router.delete('/saved-repositories/:id', asyncHandler(contributionController.removeSavedRepository));

router.post('/saved-issues', validateBody(saveIssueSchema), asyncHandler(contributionController.saveIssue));
router.patch('/saved-issues/:id', validateBody(savedItemPatchSchema), asyncHandler(contributionController.updateSavedIssue));
router.delete('/saved-issues/:id', asyncHandler(contributionController.removeSavedIssue));

router.post('/saved-resources', validateBody(saveResourceSchema), asyncHandler(contributionController.saveResource));
router.patch('/saved-resources/:id', validateBody(savedItemPatchSchema), asyncHandler(contributionController.updateSavedResource));
router.delete('/saved-resources/:id', asyncHandler(contributionController.removeSavedResource));

export default router;
