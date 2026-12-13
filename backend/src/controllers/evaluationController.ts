import { Request, Response } from 'express';
import { profileRepository } from '../repositories/profileRepository';
import { crossProjectService } from '../services/evaluation/crossProjectService';
import { researchEvaluationService } from '../services/evaluation/researchEvaluationService';

export const evaluationController = {
  getWeights(_req: Request, res: Response) {
    res.json({
      success: true,
      data: researchEvaluationService.getConfiguredWeights(),
    });
  },

  updateWeights(req: Request, res: Response) {
    const updated = researchEvaluationService.updateConfiguredWeights(req.body);
    res.json({ success: true, data: updated });
  },

  async listDatasets(_req: Request, res: Response) {
    const datasets = await researchEvaluationService.listDatasets();
    res.json({ success: true, data: datasets });
  },

  async createDataset(req: Request, res: Response) {
    const dataset = await researchEvaluationService.createDataset(req.body);
    res.status(201).json({ success: true, data: dataset });
  },

  async runRecommendationBenchmark(req: Request, res: Response) {
    const result = await researchEvaluationService.runRecommendationBenchmark(req.body);
    res.status(201).json({ success: true, data: result });
  },

  async listRecommendationRuns(_req: Request, res: Response) {
    const runs = await researchEvaluationService.listRecommendationRuns();
    res.json({ success: true, data: runs });
  },

  async runRagBenchmark(req: Request, res: Response) {
    const result = await researchEvaluationService.runRagBenchmark(req.body);
    res.status(201).json({ success: true, data: result });
  },

  async listRagRuns(_req: Request, res: Response) {
    const runs = await researchEvaluationService.listRagRuns();
    res.json({ success: true, data: runs });
  },

  async evaluateCode(req: Request, res: Response) {
    const result = await researchEvaluationService.evaluateGeneratedCode(req.body);
    res.status(201).json({ success: true, data: result });
  },

  async listCodeRuns(_req: Request, res: Response) {
    const runs = await researchEvaluationService.listCodeRuns();
    res.json({ success: true, data: runs });
  },

  async submitHumanAssessment(req: Request, res: Response) {
    const record = await researchEvaluationService.submitHumanAssessment(req.body);
    res.status(201).json({ success: true, data: record });
  },

  async listHumanAssessments(req: Request, res: Response) {
    const runId = req.query.runId ? String(req.query.runId) : undefined;
    const data = await researchEvaluationService.listHumanAssessments(runId);
    res.json({ success: true, data });
  },

  async runCrossProject(req: Request, res: Response) {
    const profile = req.user ? await profileRepository.getByUid(req.user.uid) : null;
    const result = await crossProjectService.runCrossProjectEvaluation({
      profile,
      useLiveGitHub: Boolean(req.body?.useLiveGitHub),
    });
    res.json({ success: true, data: result });
  },
};
