import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { z } from 'zod';

const backendEnvPath = path.resolve(__dirname, '../../.env');
const initialEnvPort = process.env.PORT;
dotenv.config({ path: backendEnvPath, override: !process.env.VITEST && !process.env.RENDER });
dotenv.config();
if (initialEnvPort) {
  process.env.PORT = initialEnvPort;
}
let lastEnvMtimeMs = 0;
try {
  if (fs.existsSync(backendEnvPath)) {
    lastEnvMtimeMs = fs.statSync(backendEnvPath).mtimeMs;
  }
} catch {
  // ignore stat error
}

const DEFAULT_GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-20b';
const DEFAULT_OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
const DEFAULT_OPENROUTER_MODEL = 'openrouter/free';
const DEFAULT_GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

function parseBoolEnv(defaultValue: boolean) {
  return z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((val) => {
      if (val === undefined || val === '') return defaultValue;
      if (typeof val === 'boolean') return val;
      const normalized = val.trim().toLowerCase();
      if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
      if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true;
      return defaultValue;
    });
}

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8081),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  GITHUB_TOKEN: z.string().optional().default(''),
  GITHUB_CLIENT_ID: z.string().optional().default(''),
  GITHUB_CLIENT_SECRET: z.string().optional().default(''),
  GITHUB_OAUTH_CALLBACK_URL: z
    .string()
    .optional()
    .default('http://localhost:8081/api/auth/github/callback'),
  SESSION_SECRET: z.string().optional().default(''),

  // Provider 1: Groq (Primary)
  GROQ_API_KEY: z.string().trim().optional().default(''),
  GROQ_API_BASE_URL: z
    .string()
    .trim()
    .url('GROQ_API_BASE_URL must be a valid URL')
    .default(DEFAULT_GROQ_BASE_URL),
  GROQ_MODEL: z.string().trim().min(1).default(DEFAULT_GROQ_MODEL),
  GROQ_TIMEOUT_MS: z.coerce.number().int().positive().max(120000).default(45000),
  GROQ_MAX_TOKENS: z.coerce.number().int().positive().max(16384).default(6144),

  // Provider 2: OpenRouter (First Backup - Free Models Only)
  OPENROUTER_API_KEY: z.string().trim().optional().default(''),
  OPENROUTER_API_BASE_URL: z
    .string()
    .trim()
    .url('OPENROUTER_API_BASE_URL must be a valid URL')
    .default(DEFAULT_OPENROUTER_BASE_URL),
  OPENROUTER_MODEL: z.string().trim().min(1).default(DEFAULT_OPENROUTER_MODEL),

  // Provider 3: Google Gemini (Second Backup - Free Tier Models Only)
  GEMINI_API_KEY: z.string().trim().optional().default(''),
  GEMINI_API_BASE_URL: z
    .string()
    .trim()
    .url('GEMINI_API_BASE_URL must be a valid URL')
    .default(DEFAULT_GEMINI_BASE_URL),
  GEMINI_MODEL: z.string().trim().min(1).default(DEFAULT_GEMINI_MODEL),

  // Provider 4: Optional Additional Free Provider (explicitly approved free tier only)
  EXTRA_FREE_PROVIDER_NAME: z.string().trim().optional().default(''),
  EXTRA_FREE_PROVIDER_API_KEY: z.string().trim().optional().default(''),
  EXTRA_FREE_PROVIDER_BASE_URL: z.string().trim().optional().default(''),
  EXTRA_FREE_PROVIDER_MODEL: z.string().trim().optional().default(''),
  EXTRA_FREE_PROVIDER_APPROVED_FREE: parseBoolEnv(false),

  // Multi-provider Router Controls
  AI_PROVIDER: z.enum(['groq', 'openrouter', 'gemini', 'mock']).default('groq'),
  AI_PRIMARY_PROVIDER: z.enum(['groq', 'openrouter', 'gemini', 'custom_free']).default('groq'),
  AI_FALLBACK_ENABLED: parseBoolEnv(true),
  AI_FREE_MODELS_ONLY: parseBoolEnv(true),
  AI_MAX_RETRIES: z.coerce.number().int().min(0).max(4).default(2),

  // Dedicated Embeddings (kept separate from chat generation failover)
  EMBEDDING_API_KEY: z.string().optional().default(''),
  EMBEDDING_API_BASE_URL: z.string().optional().default(''),
  EMBEDDING_MODEL: z.string().optional().default(''),

  // Firebase Admin SDK (Firestore persistence)
  FIREBASE_PROJECT_ID: z.string().optional().default(''),
  FIREBASE_CLIENT_EMAIL: z.string().optional().default(''),
  FIREBASE_PRIVATE_KEY: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment variables');
}

export const env = parsed.data;

if (env.NODE_ENV === 'production' && env.AI_PROVIDER === 'mock') {
  throw new Error('AI_PROVIDER cannot be set to "mock" in production.');
}

// Ephemeral fallback secret for local dev/test when SESSION_SECRET is unset
const runtimeFallbackSecret = crypto.randomBytes(32).toString('hex');
export const resolvedSessionSecret = env.SESSION_SECRET || runtimeFallbackSecret;

export const isFirebaseConfigured = Boolean(
  env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY
);

export const isGitHubOAuthConfigured = Boolean(
  env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET
);

export const isGitHubTokenConfigured = Boolean(env.GITHUB_TOKEN);

export const isGroqConfigured = Boolean(env.GROQ_API_KEY);
export const isOpenRouterConfigured = Boolean(env.OPENROUTER_API_KEY);
export const isGeminiConfigured = Boolean(env.GEMINI_API_KEY);

/**
 * Re-reads backend/.env in non-test environments when .env is created or modified
 * after server startup so rotated API keys take effect without restarting.
 */
export function ensureProviderKeysLoaded(): void {
  if (!process.env.VITEST && env.NODE_ENV !== 'test') {
    try {
      if (fs.existsSync(backendEnvPath)) {
        const mtime = fs.statSync(backendEnvPath).mtimeMs;
        if (mtime !== lastEnvMtimeMs) {
          lastEnvMtimeMs = mtime;
          dotenv.config({ path: backendEnvPath, override: !process.env.RENDER });
          if (process.env.GROQ_API_KEY?.trim()) env.GROQ_API_KEY = process.env.GROQ_API_KEY.trim();
          if (process.env.GROQ_MODEL?.trim()) env.GROQ_MODEL = process.env.GROQ_MODEL.trim();
          if (process.env.GROQ_API_BASE_URL?.trim()) env.GROQ_API_BASE_URL = process.env.GROQ_API_BASE_URL.trim();
          if (process.env.OPENROUTER_API_KEY?.trim()) env.OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY.trim();
          if (process.env.OPENROUTER_MODEL?.trim()) env.OPENROUTER_MODEL = process.env.OPENROUTER_MODEL.trim();
          if (process.env.GEMINI_API_KEY?.trim()) env.GEMINI_API_KEY = process.env.GEMINI_API_KEY.trim();
          if (process.env.GEMINI_MODEL?.trim()) env.GEMINI_MODEL = process.env.GEMINI_MODEL.trim();
          if (typeof process.env.GITHUB_TOKEN === 'string') env.GITHUB_TOKEN = process.env.GITHUB_TOKEN.trim();
        }
      }
    } catch {
      // Keep current env in memory if stat/reload fails transiently
    }
  }
}

export function ensureGroqKeyLoaded(): string {
  ensureProviderKeysLoaded();
  return env.GROQ_API_KEY?.trim() || '';
}

export const isEmbeddingConfigured = Boolean(
  env.EMBEDDING_API_KEY && env.EMBEDDING_API_BASE_URL && env.EMBEDDING_MODEL
);
