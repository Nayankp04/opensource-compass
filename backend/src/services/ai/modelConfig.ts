import { env } from '../../config/env';
import { ApiError } from '../../utils/ApiError';

export type AIProviderId = 'groq' | 'openrouter' | 'gemini' | 'custom_free';

export type AITaskType =
  | 'developer_profile'
  | 'repo_recommendation'
  | 'issue_suitability'
  | 'rag_chat'
  | 'code_explanation'
  | 'code_debugging'
  | 'contribution_guidance'
  | 'general';

export interface ModelCapabilities {
  supportsJsonMode: boolean;
  supportsReasoningEffort: boolean;
  maxContextTokens: number;
  maxOutputTokens: number;
  isReasoningModel: boolean;
}

const APPROVED_GROQ_FREE_MODELS = new Set<string>([
  'openai/gpt-oss-20b',
  'openai/gpt-oss-120b',
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
  'meta-llama/llama-4-scout-17b-16e-instruct',
  'qwen/qwen3-32b',
  'gemma2-9b-it',
]);

const APPROVED_GEMINI_FREE_MODELS = new Set<string>([
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
  'gemini-1.5-flash',
  'gemini-1.5-flash-8b',
]);

const KNOWN_PAID_MODEL_PATTERNS: RegExp[] = [
  /^openai\/gpt-4/i,
  /^gpt-4/i,
  /^openai\/o[134]/i,
  /^anthropic\/claude/i,
  /^claude-/i,
  /^openrouter\/auto$/i,
  /^gemini-.*-(pro|ultra)$/i,
  /:(thinking|nitro|extended)$/i,
];

const MODEL_CAPABILITY_OVERRIDES: Record<string, Partial<ModelCapabilities>> = {
  'openai/gpt-oss-20b': {
    supportsJsonMode: true,
    supportsReasoningEffort: true,
    isReasoningModel: true,
    maxContextTokens: 131072,
    maxOutputTokens: 16384,
  },
  'openai/gpt-oss-120b': {
    supportsJsonMode: true,
    supportsReasoningEffort: true,
    isReasoningModel: true,
    maxContextTokens: 131072,
    maxOutputTokens: 16384,
  },
  'llama-3.3-70b-versatile': {
    supportsJsonMode: true,
    supportsReasoningEffort: false,
    isReasoningModel: false,
    maxContextTokens: 128000,
    maxOutputTokens: 8192,
  },
  'llama-3.1-8b-instant': {
    supportsJsonMode: true,
    supportsReasoningEffort: false,
    isReasoningModel: false,
    maxContextTokens: 128000,
    maxOutputTokens: 8192,
  },
  'openrouter/free': {
    supportsJsonMode: false, // Free router selects models dynamically; rely on strict prompt JSON instead of response_format
    supportsReasoningEffort: false,
    isReasoningModel: false,
    maxContextTokens: 32768,
    maxOutputTokens: 4096,
  },
  'gemini-2.5-flash': {
    supportsJsonMode: true,
    supportsReasoningEffort: false,
    isReasoningModel: false,
    maxContextTokens: 1000000,
    maxOutputTokens: 8192,
  },
  'gemini-2.5-flash-lite': {
    supportsJsonMode: true,
    supportsReasoningEffort: false,
    isReasoningModel: false,
    maxContextTokens: 1000000,
    maxOutputTokens: 8192,
  },
  'gemini-2.0-flash': {
    supportsJsonMode: true,
    supportsReasoningEffort: false,
    isReasoningModel: false,
    maxContextTokens: 1000000,
    maxOutputTokens: 8192,
  },
};

export function isFreeModelApproved(
  providerId: AIProviderId,
  modelId: string,
): { approved: boolean; reason?: string } {
  const model = (modelId || '').trim();
  if (!model) {
    return { approved: false, reason: `Empty model ID configured for ${providerId}.` };
  }

  for (const paidPattern of KNOWN_PAID_MODEL_PATTERNS) {
    if (paidPattern.test(model) && !model.endsWith(':free')) {
      return {
        approved: false,
        reason: `Model "${model}" matches restricted paid model policy (${paidPattern.source}).`,
      };
    }
  }

  if (providerId === 'groq') {
    if (APPROVED_GROQ_FREE_MODELS.has(model)) {
      return { approved: true };
    }
    return {
      approved: false,
      reason: `Groq model "${model}" is not in the verified free/sandbox allowlist.`,
    };
  }

  if (providerId === 'openrouter') {
    if (model === 'openrouter/free' || model.endsWith(':free')) {
      return { approved: true };
    }
    return {
      approved: false,
      reason: `OpenRouter model "${model}" is blocked because only "openrouter/free" or explicit ":free" endpoints are permitted.`,
    };
  }

  if (providerId === 'gemini') {
    const bare = model.replace(/^models\//i, '');
    if (APPROVED_GEMINI_FREE_MODELS.has(bare)) {
      return { approved: true };
    }
    return {
      approved: false,
      reason: `Gemini model "${model}" is not in the verified free-tier allowlist.`,
    };
  }

  if (providerId === 'custom_free') {
    if (!env.EXTRA_FREE_PROVIDER_APPROVED_FREE) {
      return {
        approved: false,
        reason:
          'Additional provider cannot be used unless EXTRA_FREE_PROVIDER_APPROVED_FREE=true confirms it is free-tier only.',
      };
    }
    return { approved: true };
  }

  return { approved: false, reason: `Unknown AI provider "${providerId}".` };
}

export function assertModelAllowed(providerId: AIProviderId, modelId: string): void {
  if (!env.AI_FREE_MODELS_ONLY) {
    return;
  }
  const check = isFreeModelApproved(providerId, modelId);
  if (!check.approved) {
    throw new ApiError(
      400,
      `Free-models-only protection blocked "${providerId}:${modelId}": ${check.reason}`,
      'AI_PAID_MODEL_BLOCKED',
    );
  }
}

export function getModelCapabilities(providerId: AIProviderId, modelId: string): ModelCapabilities {
  const normalized = modelId.replace(/^models\//i, '').trim();
  const specific = MODEL_CAPABILITY_OVERRIDES[normalized];
  if (specific) {
    return {
      supportsJsonMode: specific.supportsJsonMode ?? false,
      supportsReasoningEffort: specific.supportsReasoningEffort ?? false,
      isReasoningModel: specific.isReasoningModel ?? false,
      maxContextTokens: specific.maxContextTokens ?? 32768,
      maxOutputTokens: specific.maxOutputTokens ?? 4096,
    };
  }

  if (providerId === 'openrouter') {
    return {
      supportsJsonMode: false,
      supportsReasoningEffort: false,
      isReasoningModel: /r1|qwq|gpt-oss/i.test(normalized),
      maxContextTokens: 32768,
      maxOutputTokens: 4096,
    };
  }

  if (providerId === 'gemini') {
    return {
      supportsJsonMode: true,
      supportsReasoningEffort: false,
      isReasoningModel: false,
      maxContextTokens: 1000000,
      maxOutputTokens: 8192,
    };
  }

  return {
    supportsJsonMode: providerId === 'groq',
    supportsReasoningEffort: /gpt-oss/i.test(normalized),
    isReasoningModel: /gpt-oss|qwen3|deepseek-r1|qwq/i.test(normalized),
    maxContextTokens: 32768,
    maxOutputTokens: 6144,
  };
}

export function selectTaskModel(
  providerId: AIProviderId,
  taskType: AITaskType = 'general',
  explicitModel?: string,
): string {
  if (explicitModel?.trim()) {
    assertModelAllowed(providerId, explicitModel.trim());
    return explicitModel.trim();
  }

  if (providerId === 'groq') {
    const configured = (env.GROQ_MODEL || 'openai/gpt-oss-20b').trim();
    assertModelAllowed('groq', configured);
    return configured;
  }

  if (providerId === 'openrouter') {
    const configured = (env.OPENROUTER_MODEL || 'openrouter/free').trim();
    assertModelAllowed('openrouter', configured);
    return configured;
  }

  if (providerId === 'gemini') {
    const defaultForTask =
      taskType === 'issue_suitability' || taskType === 'repo_recommendation'
        ? env.GEMINI_MODEL || 'gemini-2.5-flash'
        : env.GEMINI_MODEL || 'gemini-2.5-flash';
    const configured = defaultForTask.trim();
    assertModelAllowed('gemini', configured);
    return configured;
  }

  const extraModel = (env.EXTRA_FREE_PROVIDER_MODEL || '').trim();
  assertModelAllowed('custom_free', extraModel);
  return extraModel;
}
