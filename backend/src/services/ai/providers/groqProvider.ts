import { ensureGroqKeyLoaded, env } from '../../../config/env';
import { AITaskType, selectTaskModel } from '../modelConfig';
import {
  callOpenAICompatibleChat,
  RoutableChatMessage,
  RoutableChatOptions,
  RoutableChatResponse,
  RoutableLLMProvider,
} from './baseProvider';

export class GroqProvider implements RoutableLLMProvider {
  readonly id = 'groq' as const;
  readonly displayName = 'Groq';

  getApiKey(): string {
    return ensureGroqKeyLoaded();
  }

  isConfigured(): boolean {
    return Boolean(this.getApiKey());
  }

  getBaseUrl(): string {
    return (env.GROQ_API_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/$/, '');
  }

  getConfiguredModel(taskType: AITaskType = 'general'): string {
    return selectTaskModel('groq', taskType);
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
      maxTokens: options.maxTokens ?? env.GROQ_MAX_TOKENS ?? 6144,
      jsonMode: options.jsonMode,
      timeoutMs: env.GROQ_TIMEOUT_MS || 45000,
    });
  }
}

export const groqProvider = new GroqProvider();
