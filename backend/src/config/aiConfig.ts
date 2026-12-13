import { ensureGroqKeyLoaded, env, isEmbeddingConfigured } from './env';

export interface AIStatusConfig {
  activeProvider: 'groq' | 'mock' | 'unconfigured';
  groqConfigured: boolean;
  embeddingMode: 'semantic' | 'lexical';
  model: string;
  baseUrl: string;
}

export function getAIStatusConfig(): AIStatusConfig {
  const groqConfigured = Boolean(ensureGroqKeyLoaded());
  let activeProvider: 'groq' | 'mock' | 'unconfigured' = 'unconfigured';

  if (env.AI_PROVIDER === 'mock' && env.NODE_ENV !== 'production') {
    activeProvider = 'mock';
  } else if (groqConfigured && env.AI_PROVIDER === 'groq') {
    activeProvider = 'groq';
  } else if (env.NODE_ENV === 'test') {
    activeProvider = 'mock';
  }

  const model =
    activeProvider === 'groq'
      ? env.GROQ_MODEL || 'openai/gpt-oss-20b'
      : activeProvider === 'mock'
        ? 'mock-dev-test-provider'
        : 'unconfigured';

  return {
    activeProvider,
    groqConfigured,
    embeddingMode: isEmbeddingConfigured ? 'semantic' : 'lexical',
    model,
    baseUrl: env.GROQ_API_BASE_URL || 'https://api.groq.com/openai/v1',
  };
}
