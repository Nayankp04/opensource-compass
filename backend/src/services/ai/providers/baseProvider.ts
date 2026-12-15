import axios from 'axios';
import { ApiError } from '../../../utils/ApiError';
import { BoundedConcurrencyQueue } from '../../../utils/scalableCache';
import { AIProviderId, AITaskType, getModelCapabilities } from '../modelConfig';

export interface RoutableChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface RoutableChatOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
  taskType?: AITaskType;
}

export interface RoutableChatResponse {
  content: string;
  providerId: AIProviderId;
  providerDisplayName: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  finishReason?: string;
}

export interface RoutableLLMProvider {
  readonly id: AIProviderId;
  readonly displayName: string;
  isConfigured(): boolean;
  getConfiguredModel(taskType?: AITaskType): string;
  getBaseUrl(): string;
  getApiKey(): string;
  generateChat(
    messages: RoutableChatMessage[],
    options: RoutableChatOptions & { model: string },
  ): Promise<RoutableChatResponse>;
}

const upstreamQueue = new BoundedConcurrencyQueue(16, 500);

export function getProviderQueueStats() {
  return upstreamQueue.getStats();
}

/**
 * Shared OpenAI-compatible chat completions request helper used by Groq,
 * OpenRouter, and optional approved free-tier OpenAI-compatible providers.
 */
export async function callOpenAICompatibleChat(params: {
  providerId: AIProviderId;
  providerDisplayName: string;
  endpoint: string;
  apiKey: string;
  model: string;
  messages: RoutableChatMessage[];
  temperature?: number;
  maxTokens: number;
  jsonMode?: boolean;
  timeoutMs: number;
  extraHeaders?: Record<string, string>;
}): Promise<RoutableChatResponse> {
  const caps = getModelCapabilities(params.providerId, params.model);
  const clampedMaxTokens = Math.min(params.maxTokens, caps.maxOutputTokens);

  const requestBody: Record<string, unknown> = {
    model: params.model,
    messages: params.messages,
    temperature: params.temperature ?? 0.2,
    max_tokens: clampedMaxTokens,
  };

  if (caps.supportsReasoningEffort) {
    requestBody.reasoning_effort = 'low';
  }
  if (params.jsonMode && caps.supportsJsonMode) {
    requestBody.response_format = { type: 'json_object' };
  }

  const response = await upstreamQueue.run(() =>
    axios.post<{
      choices?: Array<{
        finish_reason?: string | null;
        message?: { content?: string | null; reasoning?: string | null };
      }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    }>(params.endpoint, requestBody, {
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        'Content-Type': 'application/json',
        ...(params.extraHeaders || {}),
      },
      timeout: params.timeoutMs,
    }),
  );

  const choice = response.data?.choices?.[0];
  const content = choice?.message?.content;
  const finishReason = choice?.finish_reason || undefined;

  if (!content || typeof content !== 'string' || !content.trim()) {
    const prefix = params.providerId.toUpperCase();
    const reasonHint =
      finishReason === 'length'
        ? `${params.providerDisplayName} hit the token limit during reasoning before producing output.`
        : `${params.providerDisplayName} API returned an empty completion.`;
    throw new ApiError(502, reasonHint, `${prefix}_EMPTY_RESPONSE`, { finishReason });
  }

  return {
    content,
    providerId: params.providerId,
    providerDisplayName: params.providerDisplayName,
    model: params.model,
    promptTokens: Number(response.data?.usage?.prompt_tokens ?? 0) || 0,
    completionTokens: Number(response.data?.usage?.completion_tokens ?? 0) || 0,
    finishReason,
  };
}
