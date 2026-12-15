import axios from 'axios';
import { ensureProviderKeysLoaded, env } from '../../../config/env';
import { ApiError } from '../../../utils/ApiError';
import { AITaskType, selectTaskModel } from '../modelConfig';
import {
  RoutableChatMessage,
  RoutableChatOptions,
  RoutableChatResponse,
  RoutableLLMProvider,
} from './baseProvider';

export class GeminiProvider implements RoutableLLMProvider {
  readonly id = 'gemini' as const;
  readonly displayName = 'Gemini';

  getApiKey(): string {
    ensureProviderKeysLoaded();
    return env.GEMINI_API_KEY?.trim() || '';
  }

  isConfigured(): boolean {
    return Boolean(this.getApiKey());
  }

  getBaseUrl(): string {
    return (env.GEMINI_API_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta').replace(
      /\/$/,
      '',
    );
  }

  getConfiguredModel(taskType: AITaskType = 'general'): string {
    return selectTaskModel('gemini', taskType);
  }

  async generateChat(
    messages: RoutableChatMessage[],
    options: RoutableChatOptions & { model: string },
  ): Promise<RoutableChatResponse> {
    const apiKey = this.getApiKey();
    const bareModel = options.model.replace(/^models\//i, '');
    const endpoint = `${this.getBaseUrl()}/models/${encodeURIComponent(bareModel)}:generateContent`;

    const systemParts: string[] = [];
    const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

    for (const msg of messages) {
      if (msg.role === 'system') {
        if (msg.content.trim()) {
          systemParts.push(msg.content.trim());
        }
      } else {
        contents.push({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: msg.content }],
        });
      }
    }

    if (contents.length === 0) {
      contents.push({ role: 'user', parts: [{ text: systemParts.join('\n') || 'Hello' }] });
    }

    const generationConfig: Record<string, unknown> = {
      temperature: options.temperature ?? 0.2,
      maxOutputTokens: Math.min(options.maxTokens ?? 6144, 8192),
    };
    if (options.jsonMode) {
      generationConfig.responseMimeType = 'application/json';
    }

    const payload: Record<string, unknown> = {
      contents,
      generationConfig,
    };

    if (systemParts.length > 0) {
      payload.systemInstruction = {
        parts: [{ text: systemParts.join('\n\n') }],
      };
    }

    const response = await axios.post<{
      candidates?: Array<{
        finishReason?: string;
        content?: { parts?: Array<{ text?: string }> };
      }>;
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
      };
    }>(endpoint, payload, {
      headers: {
        'x-goog-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      timeout: env.GROQ_TIMEOUT_MS || 45000,
    });

    const candidate = response.data?.candidates?.[0];
    const text = (candidate?.content?.parts || [])
      .map((p) => p.text || '')
      .join('')
      .trim();

    if (!text) {
      throw new ApiError(
        502,
        'Google Gemini API returned an empty completion.',
        'GEMINI_EMPTY_RESPONSE',
        { finishReason: candidate?.finishReason },
      );
    }

    return {
      content: text,
      providerId: this.id,
      providerDisplayName: this.displayName,
      model: bareModel,
      promptTokens: Number(response.data?.usageMetadata?.promptTokenCount ?? 0) || 0,
      completionTokens: Number(response.data?.usageMetadata?.candidatesTokenCount ?? 0) || 0,
      finishReason: candidate?.finishReason,
    };
  }
}

export const geminiProvider = new GeminiProvider();
