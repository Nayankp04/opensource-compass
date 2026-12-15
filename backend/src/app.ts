import cors from 'cors';
import express, { Request, Response } from 'express';
import helmet from 'helmet';
import { getAIStatusConfig } from './config/aiConfig';
import {
  env,
  isFirebaseConfigured,
  isGitHubOAuthConfigured,
  isGitHubTokenConfigured,
} from './config/env';
import { getFirestoreDiagnostics, verifyFirestoreConnection } from './config/firebaseAdmin';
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

async function handleHealthCheck(req: Request, res: Response) {
  const aiStatus = getAIStatusConfig();
  const forceDeepCheck = req.query.deep === 'true';

  const dbDiag =
    isFirebaseConfigured && env.NODE_ENV !== 'test'
      ? await verifyFirestoreConnection({ force: forceDeepCheck })
      : getFirestoreDiagnostics();

  const firestoreHealthy =
    env.NODE_ENV === 'test'
      ? true
      : isFirebaseConfigured
        ? dbDiag.verified && dbDiag.operational
        : env.NODE_ENV !== 'production';

  const aiHealthy =
    env.NODE_ENV === 'production'
      ? aiStatus.hasConfiguredProvider
      : true;

  const isHealthy = firestoreHealthy && aiHealthy;
  const statusCode = isHealthy ? 200 : 503;

  res.status(statusCode).json({
    success: isHealthy,
    data: {
      status: isHealthy ? 'ok' : 'unhealthy',
      service: 'OpenSource Compass API',
      environment: env.NODE_ENV,
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      integrations: {
        firestore:
          dbDiag.verified && dbDiag.operational
            ? 'configured'
            : dbDiag.configured
              ? 'unavailable'
              : 'demo-in-memory',
        githubOAuth: isGitHubOAuthConfigured ? 'configured' : 'not-configured',
        githubToken: isGitHubTokenConfigured ? 'configured' : 'unauthenticated-public-rate-limit',
        aiProvider: aiStatus.activeProvider,
        groqConfigured: aiStatus.groqConfigured,
        openRouterConfigured: aiStatus.openRouterConfigured,
        geminiConfigured: aiStatus.geminiConfigured,
        fallbackEnabled: aiStatus.fallbackEnabled,
        freeModelsOnly: aiStatus.freeModelsOnly,
        groqModel: aiStatus.model,
        embeddingMode: aiStatus.embeddingMode,
      },
      aiProviders: aiStatus.configuredProviders,
      aiFailover: aiOrchestrator.getProviderStatus().failover,
      database: {
        configured: dbDiag.configured,
        adminInitialized: dbDiag.adminInitialized,
        verified: dbDiag.verified,
        persistenceMode: dbDiag.persistenceMode,
        lastVerifiedAt: dbDiag.lastVerifiedAt,
        ...(dbDiag.latencyMs !== undefined ? { latencyMs: dbDiag.latencyMs } : {}),
        ...(dbDiag.error ? { error: dbDiag.error } : {}),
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
}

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

  // Root and platform health probes (supports both GET and HEAD cleanly)
  app.get('/', (_req, res) => {
    res.status(200).json({
      success: true,
      service: 'OpenSource Compass API',
      status: 'ok',
      environment: env.NODE_ENV,
      health: '/health',
      apiHealth: '/api/health',
    });
  });

  app.get('/health', (req, res, next) => {
    void handleHealthCheck(req, res).catch(next);
  });

  app.use('/api', generalRateLimiter);

  app.get('/api/health', (req, res, next) => {
    void handleHealthCheck(req, res).catch(next);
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
