import { ensureProviderKeysLoaded, env } from '../../../config/env';
import { AITaskType, selectTaskModel } from '../modelConfig';
import {
  callOpenAICompatibleChat,
  RoutableChatMessage,
  RoutableChatOptions,
  RoutableChatResponse,
  RoutableLLMProvider,
} from './baseProvider';

export class OpenRouterProvider implements RoutableLLMProvider {
  readonly id = 'openrouter' as const;
  readonly displayName = 'OpenRouter';

  getApiKey(): string {
    ensureProviderKeysLoaded();
    return env.OPENROUTER_API_KEY?.trim() || '';
  }

  isConfigured(): boolean {
    return Boolean(this.getApiKey());
  }

  getBaseUrl(): string {
    return (env.OPENROUTER_API_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/$/, '');
  }

  getConfiguredModel(taskType: AITaskType = 'general'): string {
    return selectTaskModel('openrouter', taskType);
  }

  async generateChat(
    messages: RoutableChatMessage[],
    options: RoutableChatOptions & { model: string },
  ): Promise<RoutableChatResponse> {
    const apiKey = this.getApiKey();
    const endpoint = `${this.getBaseUrl()}/chat/completions`;
    return callOpenAICompatibleChat({
      providerId: this.id,
      providerDisplayName: this.displayName,
      endpoint,
      apiKey,
      model: options.model,
      messages,
      temperature: options.temperature,
      maxTokens: options.maxTokens ?? 4096,
      jsonMode: options.jsonMode,
      timeoutMs: env.GROQ_TIMEOUT_MS || 45000,
      extraHeaders: {
        'HTTP-Referer': env.FRONTEND_URL || 'http://localhost:5173',
        'X-Title': 'OpenSource Compass',
      },
    });
  }
}

export const openRouterProvider = new OpenRouterProvider();
