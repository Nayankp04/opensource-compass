import { createApp } from './app';
import { getAIStatusConfig } from './config/aiConfig';
import { env, isFirebaseConfigured } from './config/env';
import { verifyFirestoreConnection } from './config/firebaseAdmin';
import { logger } from './utils/logger';

const app = createApp();
const aiStatus = getAIStatusConfig();

const server = app.listen(env.PORT, '0.0.0.0', 4096, () => {
  logger.info(`OpenSource Compass backend listening on http://localhost:${env.PORT}`, {
    port: env.PORT,
    env: env.NODE_ENV,
    aiProvider: aiStatus.activeProvider,
    groqConfigured: aiStatus.groqConfigured,
    model: aiStatus.model,
    baseUrl: aiStatus.baseUrl,
  });

  if (!aiStatus.hasConfiguredProvider && env.NODE_ENV !== 'test') {
    logger.warn('No AI provider API key is configured in environment; AI reasoning routes will return 503 until GROQ_API_KEY, OPENROUTER_API_KEY, or GEMINI_API_KEY is set.');
  }

  if (isFirebaseConfigured && env.NODE_ENV !== 'test') {
    void verifyFirestoreConnection({ force: true }).then((result) => {
      if (result.verified) {
        logger.info('Firestore persistence verified (write/read/delete check passed).', {
          persistenceMode: result.persistenceMode,
          latencyMs: result.latencyMs,
        });
      } else {
        logger.error('Firestore verification failed at startup; persistence falling back.', {
          persistenceMode: result.persistenceMode,
          error: result.error,
        });
      }
    });
  }
});

// High-concurrency HTTP keep-alive & large-backlog tuning
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;
server.requestTimeout = 30_000;
server.maxRequestsPerSocket = 0;
