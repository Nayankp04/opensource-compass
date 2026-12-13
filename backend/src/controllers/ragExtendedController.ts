import { Request, Response } from 'express';
import { z } from 'zod';
import { contextRetriever } from '../services/rag/contextRetriever';
import { repositoryIndexer } from '../services/rag/repositoryIndexer';

const indexSchema = z.object({
  owner: z.string().trim().min(1),
  repo: z.string().trim().min(1),
  branch: z.string().trim().optional(),
  selectedPaths: z.array(z.string()).optional(),
  focusKeywords: z.array(z.string()).optional(),
  maxFiles: z.coerce.number().int().min(1).max(200).optional(),
  maxContextTokens: z.coerce.number().int().min(500).max(32000).optional(),
});

const searchSchema = z.object({
  repositoryId: z.string().trim().min(1),
  query: z.string().trim().min(1),
  topK: z.coerce.number().int().min(1).max(20).optional(),
  maxContextTokens: z.coerce.number().int().min(400).max(24000).optional(),
});

export const ragExtendedController = {
  async indexRepository(req: Request, res: Response) {
    const parsed = indexSchema.parse(req.body);
    const status = await repositoryIndexer.indexRepository(parsed);
    return res.json({ success: true, data: status });
  },

  async listIndexes(_req: Request, res: Response) {
    return res.json({ success: true, data: repositoryIndexer.listIndexes() });
  },

  async getIndexStatus(req: Request, res: Response) {
    const repositoryId = typeof req.query.repositoryId === 'string' ? req.query.repositoryId : '';
    if (repositoryId) {
      return res.json({ success: true, data: repositoryIndexer.getStatus(repositoryId) });
    }
    return res.json({ success: true, data: repositoryIndexer.listIndexes() });
  },

  async clearIndex(req: Request, res: Response) {
    const rawParam = Array.isArray(req.params.repositoryId)
      ? req.params.repositoryId[0]
      : req.params.repositoryId || '';
    const repositoryId = decodeURIComponent(rawParam);
    if (!repositoryId) {
      return res.status(400).json({ success: false, message: 'repositoryId parameter is required.' });
    }
    const cleared = repositoryIndexer.clearIndex(repositoryId);
    return res.json({ success: true, data: { cleared } });
  },

  async search(req: Request, res: Response) {
    const parsed = searchSchema.parse(req.body);
    const result = await contextRetriever.searchRepositoryContext(
      parsed.repositoryId,
      parsed.query,
      parsed.topK || 6,
      parsed.maxContextTokens,
    );
    return res.json({ success: true, data: result });
  },
};
