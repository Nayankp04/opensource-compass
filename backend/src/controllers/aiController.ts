import { Request, Response } from 'express';
import { profileRepository } from '../repositories/profileRepository';
import { aiOrchestrator } from '../services/ai/AIOrchestrator';

export const aiController = {
  getStatus(_req: Request, res: Response) {
    res.json({
      success: true,
      data: aiOrchestrator.getProviderStatus(),
    });
  },

  async analyzeIssue(req: Request, res: Response) {
    const profile = req.user ? await profileRepository.getByUid(req.user.uid) : null;
    const result = await aiOrchestrator.analyzeIssue({
      ...req.body,
      profile,
    });
    res.json({ success: true, data: result });
  },

  async explainCode(req: Request, res: Response) {
    const result = await aiOrchestrator.explainCode(req.body);
    res.json({ success: true, data: result });
  },

  async suggestSolution(req: Request, res: Response) {
    const result = await aiOrchestrator.suggestSolution(req.body);
    res.json({ success: true, data: result });
  },

  async debugCode(req: Request, res: Response) {
    const result = await aiOrchestrator.debugCode(req.body);
    res.json({ success: true, data: result });
  },

  async generateTests(req: Request, res: Response) {
    const result = await aiOrchestrator.generateTests(req.body);
    res.json({ success: true, data: result });
  },

  async generatePrDescription(req: Request, res: Response) {
    const result = await aiOrchestrator.generatePrDescription(req.body);
    res.json({ success: true, data: result });
  },
};
