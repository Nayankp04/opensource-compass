import { Router } from 'express';
import { evaluationController } from '../controllers/evaluationController';
import { syntheticTestingController } from '../controllers/syntheticTestingController';
import { optionalAuth } from '../middleware/authMiddleware';
import { validateBody } from '../middleware/validationMiddleware';
import { asyncHandler } from '../utils/asyncHandler';
import {
  createEvaluationDatasetSchema,
  evaluateCodeSchema,
  humanAssessmentSchema,
  runCrossProjectSchema,
  runRagBenchmarkSchema,
  runRecommendationBenchmarkSchema,
  updateWeightsSchema,
} from '../validators/evaluationSchema';

const router = Router();

router.get('/weights', evaluationController.getWeights);
router.put('/weights', optionalAuth, validateBody(updateWeightsSchema), evaluationController.updateWeights);

router.get('/datasets', asyncHandler(evaluationController.listDatasets));
router.post('/datasets', optionalAuth, validateBody(createEvaluationDatasetSchema), asyncHandler(evaluationController.createDataset));

router.post('/recommendations/run', optionalAuth, validateBody(runRecommendationBenchmarkSchema), asyncHandler(evaluationController.runRecommendationBenchmark));
router.get('/recommendations/runs', asyncHandler(evaluationController.listRecommendationRuns));

router.post('/rag/run', optionalAuth, validateBody(runRagBenchmarkSchema), asyncHandler(evaluationController.runRagBenchmark));
router.get('/rag/runs', asyncHandler(evaluationController.listRagRuns));

router.post('/code/run', optionalAuth, validateBody(evaluateCodeSchema), asyncHandler(evaluationController.evaluateCode));
router.get('/code/runs', asyncHandler(evaluationController.listCodeRuns));

router.post('/human-assessments', optionalAuth, validateBody(humanAssessmentSchema), asyncHandler(evaluationController.submitHumanAssessment));
router.get('/human-assessments', asyncHandler(evaluationController.listHumanAssessments));

router.post('/cross-project', optionalAuth, validateBody(runCrossProjectSchema), asyncHandler(evaluationController.runCrossProject));

// Large-Scale Synthetic Data Generation, Agent Evaluation & Load Testing Lab
router.get('/synthetic/overview', syntheticTestingController.getOverview);
router.post('/synthetic/generate', optionalAuth, syntheticTestingController.generateDataset);
router.get('/synthetic/profiles', syntheticTestingController.listProfiles);
router.get('/synthetic/repositories', syntheticTestingController.listRepositories);
router.get('/synthetic/issues', syntheticTestingController.listIssues);
router.get('/synthetic/scenarios', syntheticTestingController.listScenarios);
router.post('/synthetic/run', optionalAuth, asyncHandler(syntheticTestingController.runAgentEvaluation));
router.post('/synthetic/run-live', optionalAuth, asyncHandler(syntheticTestingController.runLiveEvaluation));
router.post('/synthetic/load-test', optionalAuth, asyncHandler(syntheticTestingController.runLoadTest));
router.post('/external-dataset/ingest', optionalAuth, asyncHandler(syntheticTestingController.ingestExternalDataset));
router.post('/synthetic/multi-user-eval', optionalAuth, asyncHandler(syntheticTestingController.runMultiUserEval));
router.post('/synthetic/scale-100k', optionalAuth, asyncHandler(syntheticTestingController.run100kScaleBenchmark));

export default router;
