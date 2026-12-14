import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { getAIStatusConfig } from './config/aiConfig';
import { env, isGitHubOAuthConfigured, isGitHubTokenConfigured } from './config/env';
import { isFirestoreAvailable } from './config/firebaseAdmin';
import { registerPostAuthAnalysisHook } from './controllers/authController';
import { errorMiddleware, notFoundMiddleware } from './middleware/errorMiddleware';
import { generalRateLimiter } from './middleware/rateLimitMiddleware';
import aiRoutes from './routes/aiRoutes';
import authRoutes from './routes/authRoutes';
import contributionRoutes from './routes/contributionRoutes';
import developerRoutes from './routes/developerRoutes';
import evaluationRoutes from './routes/evaluationRoutes';
import githubRoutes from './routes/githubRoutes';
import learningRoutes from './routes/learningRoutes';
import profileRoutes from './routes/profileRoutes';
import ragRoutes from './routes/ragRoutes';
import recommendationRoutes from './routes/recommendationRoutes';
import { aiOrchestrator } from './services/ai/AIOrchestrator';
import { getGitHubScaleStats } from './services/github/githubApiService';
import { developerIntelligenceService } from './services/intelligence/developerIntelligenceService';
import { vectorStoreProvider } from './services/rag/vectorStoreProvider';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.set('etag', 'strong');

  registerPostAuthAnalysisHook((uid, githubUsername) => {
    developerIntelligenceService.triggerAsyncAnalysis(uid, githubUsername);
  });

  app.use(helmet());
  app.use(
    cors({
      origin: env.FRONTEND_URL
        ? env.FRONTEND_URL.split(',').map((o) => o.trim())
        : true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', generalRateLimiter);

  app.get('/api/health', (_req, res) => {
    const aiStatus = getAIStatusConfig();
    res.json({
      success: true,
      data: {
        status: 'ok',
        service: 'OpenSource Compass API',
        environment: env.NODE_ENV,
        integrations: {
          firestore: isFirestoreAvailable() ? 'configured' : 'demo-in-memory',
          githubOAuth: isGitHubOAuthConfigured ? 'configured' : 'not-configured',
          githubToken: isGitHubTokenConfigured ? 'configured' : 'unauthenticated-public-rate-limit',
          aiProvider: aiStatus.activeProvider,
          groqConfigured: aiStatus.groqConfigured,
          groqModel: aiStatus.model,
          embeddingMode: aiStatus.embeddingMode,
        },
        groqUsage: aiOrchestrator.getProviderStatus().usage,
        scaleTelemetry: {
          heapUsedMb: Math.round((process.memoryUsage().heapUsed / (1024 * 1024)) * 100) / 100,
          rssMb: Math.round((process.memoryUsage().rss / (1024 * 1024)) * 100) / 100,
          githubScale: getGitHubScaleStats(),
          vectorStore: vectorStoreProvider.getStats?.() || null,
        },
      },
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/developer', developerRoutes);
  app.use('/api/github', githubRoutes);
  app.use('/api/profile', profileRoutes);
  app.use('/api/recommendations', recommendationRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/rag', ragRoutes);
  app.use('/api/contributions', contributionRoutes);
  app.use('/api/learning', learningRoutes);
  app.use('/api/evaluation', evaluationRoutes);

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}
