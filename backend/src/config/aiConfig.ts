import { ensureProviderKeysLoaded, env, isEmbeddingConfigured } from './env';
import { aiRouter } from '../services/ai/aiRouter';
import { AIProviderId } from '../services/ai/modelConfig';

export interface AIStatusConfig {
  activeProvider: AIProviderId | 'mock' | 'unconfigured';
  hasConfiguredProvider: boolean;
  groqConfigured: boolean;
  openRouterConfigured: boolean;
  geminiConfigured: boolean;
  fallbackEnabled: boolean;
  freeModelsOnly: boolean;
  embeddingMode: 'semantic' | 'lexical';
  model: string;
  baseUrl: string;
  configuredProviders: Array<{
    id: AIProviderId;
    displayName: string;
    configured: boolean;
    model: string | null;
    freeOnlyApproved: boolean;
    inCooldown: boolean;
  }>;
}

export function getAIStatusConfig(): AIStatusConfig {
  ensureProviderKeysLoaded();
  const groqConfigured = Boolean(env.GROQ_API_KEY?.trim());
  const openRouterConfigured = Boolean(env.OPENROUTER_API_KEY?.trim());
  const geminiConfigured = Boolean(env.GEMINI_API_KEY?.trim());
  const providerList = aiRouter.getProviderSummaryList('general');
  const configuredValid = providerList.filter((p) => p.configured && p.freeOnlyApproved);

  let activeProvider: AIProviderId | 'mock' | 'unconfigured' = 'unconfigured';
  let activeModel = 'unconfigured';
  let baseUrl = env.GROQ_API_BASE_URL || 'https://api.groq.com/openai/v1';

  if (env.AI_PROVIDER === 'mock' && env.NODE_ENV !== 'production') {
    activeProvider = 'mock';
    activeModel = 'mock-dev-test-provider';
  } else if (configuredValid.length > 0) {
    const telemetry = aiRouter.getTelemetry();
    const readyPrimary =
      configuredValid.find((p) => !p.inCooldown) ||
      configuredValid.find((p) => p.id === telemetry.activeProviderUsed) ||
      configuredValid[0];

    activeProvider = readyPrimary.id;
    activeModel = readyPrimary.model || env.GROQ_MODEL || 'openai/gpt-oss-20b';
    if (activeProvider === 'openrouter') {
      baseUrl = env.OPENROUTER_API_BASE_URL || 'https://openrouter.ai/api/v1';
    } else if (activeProvider === 'gemini') {
      baseUrl = env.GEMINI_API_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta';
    } else if (activeProvider === 'custom_free') {
      baseUrl = env.EXTRA_FREE_PROVIDER_BASE_URL || '';
    }
  } else if (env.NODE_ENV === 'test') {
    activeProvider = 'mock';
    activeModel = 'mock-dev-test-provider';
  }

  return {
    activeProvider,
    hasConfiguredProvider: configuredValid.length > 0,
    groqConfigured,
    openRouterConfigured,
    geminiConfigured,
    fallbackEnabled: env.AI_FALLBACK_ENABLED,
    freeModelsOnly: env.AI_FREE_MODELS_ONLY,
    embeddingMode: isEmbeddingConfigured ? 'semantic' : 'lexical',
    model: activeModel,
    baseUrl,
    configuredProviders: providerList,
  };
}
