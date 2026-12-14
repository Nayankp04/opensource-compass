import { Router } from 'express';
import { agentExtendedController } from '../controllers/agentExtendedController';
import { requireAuth } from '../middleware/authMiddleware';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/status', asyncHandler(agentExtendedController.status));
router.get('/conversations', requireAuth, asyncHandler(agentExtendedController.listConversations));
router.post('/analyze-issue', requireAuth, asyncHandler(agentExtendedController.analyzeIssue));
router.post('/explain-issue', requireAuth, asyncHandler(agentExtendedController.analyzeIssue));
router.post('/analyze-repository', requireAuth, asyncHandler(agentExtendedController.analyzeRepository));
router.post('/chat', requireAuth, asyncHandler(agentExtendedController.chat));
router.post('/explain-code', requireAuth, asyncHandler(agentExtendedController.explainCode));
router.post('/suggest-solution', requireAuth, asyncHandler(agentExtendedController.suggestSolution));
router.post('/implementation-plan', requireAuth, asyncHandler(agentExtendedController.suggestSolution));
router.post('/debug', requireAuth, asyncHandler(agentExtendedController.debugCode));
router.post('/generate-tests', requireAuth, asyncHandler(agentExtendedController.generateTests));
router.post('/generate-pr-description', requireAuth, asyncHandler(agentExtendedController.generatePrDescription));
router.post('/solve-issue', requireAuth, asyncHandler(agentExtendedController.solveIssueMode));
router.post('/understand-repository', requireAuth, asyncHandler(agentExtendedController.understandRepositoryMode));

export default router;
