import { createApp } from './app';
import { getAIStatusConfig } from './config/aiConfig';
import { env } from './config/env';
import { logger } from './utils/logger';

const app = createApp();
const aiStatus = getAIStatusConfig();

const server = app.listen(env.PORT, () => {
  logger.info(`OpenSource Compass backend listening on http://localhost:${env.PORT}`, {
    port: env.PORT,
    env: env.NODE_ENV,
    aiProvider: aiStatus.activeProvider,
    groqConfigured: aiStatus.groqConfigured,
    model: aiStatus.model,
    baseUrl: aiStatus.baseUrl,
  });

  if (!aiStatus.groqConfigured && env.NODE_ENV !== 'test') {
    logger.warn('GROQ_API_KEY is missing in backend/.env; AI reasoning routes will return 503 until configured.');
  }
});

// High-concurrency HTTP keep-alive & slow-client protection
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;
server.requestTimeout = 30_000;
server.maxRequestsPerSocket = 1000;
