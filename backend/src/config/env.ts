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
  GROQ_API_KEY: z.string().trim().optional().default(''),
  GROQ_API_BASE_URL: z
    .string()
    .trim()
    .url('GROQ_API_BASE_URL must be a valid URL')
    .default(DEFAULT_GROQ_BASE_URL),
  GROQ_MODEL: z.string().trim().min(1).default(DEFAULT_GROQ_MODEL),
  GROQ_TIMEOUT_MS: z.coerce.number().int().positive().max(120000).default(45000),
  GROQ_MAX_TOKENS: z.coerce.number().int().positive().max(16384).default(6144),
  AI_PROVIDER: z.enum(['groq', 'mock']).default('groq'),
  EMBEDDING_API_KEY: z.string().optional().default(''),
  EMBEDDING_API_BASE_URL: z.string().optional().default(''),
  EMBEDDING_MODEL: z.string().optional().default(''),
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

if (env.NODE_ENV === 'production' && env.AI_PROVIDER !== 'groq') {
  throw new Error('AI_PROVIDER must be set to "groq" in production.');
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

/**
 * Re-reads backend/.env in non-test environments when .env is created or modified
 * after server startup (so rotating GROQ_API_KEY takes effect immediately).
 */
export function ensureGroqKeyLoaded(): string {
  if (!process.env.VITEST && env.NODE_ENV !== 'test') {
    try {
      if (fs.existsSync(backendEnvPath)) {
        const mtime = fs.statSync(backendEnvPath).mtimeMs;
        if (mtime !== lastEnvMtimeMs || !env.GROQ_API_KEY?.trim()) {
          lastEnvMtimeMs = mtime;
          dotenv.config({ path: backendEnvPath, override: true });
          const refreshed = (process.env.GROQ_API_KEY || '').trim();
          if (refreshed) {
            env.GROQ_API_KEY = refreshed;
          }
          if (process.env.GROQ_MODEL?.trim()) {
            env.GROQ_MODEL = process.env.GROQ_MODEL.trim();
          }
          if (process.env.GROQ_API_BASE_URL?.trim()) {
            env.GROQ_API_BASE_URL = process.env.GROQ_API_BASE_URL.trim();
          }
          if (typeof process.env.GITHUB_TOKEN === 'string') {
            env.GITHUB_TOKEN = process.env.GITHUB_TOKEN.trim();
          }
        }
      }
    } catch {
      // Keep current env in memory if stat/reload fails transiently
    }
  }
  return env.GROQ_API_KEY?.trim() || '';
}

export const isEmbeddingConfigured = Boolean(
  env.EMBEDDING_API_KEY && env.EMBEDDING_API_BASE_URL && env.EMBEDDING_MODEL
);
