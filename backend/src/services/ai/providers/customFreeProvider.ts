import { env } from '../../../config/env';
import { AITaskType, selectTaskModel } from '../modelConfig';
import {
  callOpenAICompatibleChat,
  RoutableChatMessage,
  RoutableChatOptions,
  RoutableChatResponse,
  RoutableLLMProvider,
} from './baseProvider';

export class CustomFreeProvider implements RoutableLLMProvider {
  readonly id = 'custom_free' as const;

  get displayName(): string {
    return env.EXTRA_FREE_PROVIDER_NAME?.trim() || 'Additional Free Provider';
  }

  getApiKey(): string {
    return env.EXTRA_FREE_PROVIDER_API_KEY?.trim() || '';
  }

  getBaseUrl(): string {
    return (env.EXTRA_FREE_PROVIDER_BASE_URL || '').trim().replace(/\/$/, '');
  }

  isConfigured(): boolean {
    return Boolean(
      env.EXTRA_FREE_PROVIDER_APPROVED_FREE &&
        this.getApiKey() &&
        this.getBaseUrl() &&
        env.EXTRA_FREE_PROVIDER_MODEL?.trim(),
    );
  }

  getConfiguredModel(taskType: AITaskType = 'general'): string {
    return selectTaskModel('custom_free', taskType);
  }

  async generateChat(
    messages: RoutableChatMessage[],
    options: RoutableChatOptions & { model: string },
  ): Promise<RoutableChatResponse> {
    const endpoint = `${this.getBaseUrl()}/chat/completions`;
    return callOpenAICompatibleChat({
      providerId: this.id,
      providerDisplayName: this.displayName,
      endpoint,
      apiKey: this.getApiKey(),
      model: options.model,
      messages,
      temperature: options.temperature,
      maxTokens: options.maxTokens ?? 4096,
      jsonMode: options.jsonMode,
      timeoutMs: env.GROQ_TIMEOUT_MS || 45000,
    });
  }
}

export const customFreeProvider = new CustomFreeProvider();
