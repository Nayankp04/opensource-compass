import { Request, Response } from 'express';
import { repositoryIndexer } from '../services/rag/repositoryIndexer';
import { contextRetriever } from '../services/rag/contextRetriever';

export const ragController = {
  async indexRepository(req: Request, res: Response) {
    const status = await repositoryIndexer.indexRepository(req.body);
    res.json({ success: true, data: status });
  },

  async searchContext(req: Request, res: Response) {
    const result = await contextRetriever.searchRepositoryContext(
      req.body.repositoryId,
      req.body.query,
      req.body.topK,
      req.body.maxContextTokens
    );
    res.json({ success: true, data: result });
  },

  getIndexStatus(req: Request, res: Response) {
    const status = repositoryIndexer.getStatus(String(req.params.repositoryId));
    res.json({ success: true, data: status });
  },

  listIndexes(_req: Request, res: Response) {
    res.json({ success: true, data: repositoryIndexer.listIndexes() });
  },

  clearIndex(req: Request, res: Response) {
    const cleared = repositoryIndexer.clearIndex(String(req.params.repositoryId));
    res.json({ success: true, data: { cleared } });
  },
};
