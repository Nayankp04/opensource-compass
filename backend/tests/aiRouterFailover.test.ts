import axios from 'axios';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { aiRouter } from '../src/services/ai/aiRouter';
import { assertModelAllowed, isFreeModelApproved } from '../src/services/ai/modelConfig';
import { githubApiService } from '../src/services/github/githubApiService';

const app = createApp();

function saveEnvSnapshot() {
  return {
    AI_PROVIDER: env.AI_PROVIDER,
    AI_PRIMARY_PROVIDER: env.AI_PRIMARY_PROVIDER,
    AI_FALLBACK_ENABLED: env.AI_FALLBACK_ENABLED,
    AI_FREE_MODELS_ONLY: env.AI_FREE_MODELS_ONLY,
    AI_MAX_RETRIES: env.AI_MAX_RETRIES,
    GROQ_API_KEY: env.GROQ_API_KEY,
    GROQ_MODEL: env.GROQ_MODEL,
    OPENROUTER_API_KEY: env.OPENROUTER_API_KEY,
    OPENROUTER_MODEL: env.OPENROUTER_MODEL,
    GEMINI_API_KEY: env.GEMINI_API_KEY,
    GEMINI_MODEL: env.GEMINI_MODEL,
    EXTRA_FREE_PROVIDER_NAME: env.EXTRA_FREE_PROVIDER_NAME,
    EXTRA_FREE_PROVIDER_API_KEY: env.EXTRA_FREE_PROVIDER_API_KEY,
    EXTRA_FREE_PROVIDER_BASE_URL: env.EXTRA_FREE_PROVIDER_BASE_URL,
    EXTRA_FREE_PROVIDER_MODEL: env.EXTRA_FREE_PROVIDER_MODEL,
    EXTRA_FREE_PROVIDER_APPROVED_FREE: env.EXTRA_FREE_PROVIDER_APPROVED_FREE,
  };
}

function restoreEnvSnapshot(snap: ReturnType<typeof saveEnvSnapshot>) {
  Object.assign(env, snap);
}

describe('Multi-Provider AI Routing & Free-Tier Failover Tests (Tests 1–10)', () => {
  const initialEnv = saveEnvSnapshot();

  afterEach(() => {
    restoreEnvSnapshot(initialEnv);
    aiRouter.resetCooldown();
    vi.restoreAllMocks();
  });

  it('TEST 1: Groq succeeds and returns Groq response directly', async () => {
    env.GROQ_API_KEY = 'gsk_mock_primary';
    env.GROQ_MODEL = 'openai/gpt-oss-20b';
    env.OPENROUTER_API_KEY = 'or_mock_backup';
    env.GEMINI_API_KEY = 'gem_mock_backup';
    env.AI_FALLBACK_ENABLED = true;
    env.AI_MAX_RETRIES = 0;

    const postSpy = vi.spyOn(axios, 'post').mockResolvedValueOnce({
      data: {
        choices: [{ message: { content: 'Groq primary answer' }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 25, completion_tokens: 12 },
      },
    });

    const res = await aiRouter.routeChat([{ role: 'user', content: 'Say hello' }], {
      taskType: 'general',
    });

    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(String(postSpy.mock.calls[0][0])).toContain('api.groq.com');
    expect(res.providerId).toBe('groq');
    expect(res.model).toBe('openai/gpt-oss-20b');
    expect(res.content).toBe('Groq primary answer');
    expect(res.fallbackUsed).toBe(false);
  });

  it('TEST 2 & TEST 3: Groq returns HTTP 429 and automatically switches to OpenRouter successfully', async () => {
    env.GROQ_API_KEY = 'gsk_mock_rate_limited';
    env.GROQ_MODEL = 'openai/gpt-oss-20b';
    env.OPENROUTER_API_KEY = 'or_mock_free';
    env.OPENROUTER_MODEL = 'openrouter/free';
    env.GEMINI_API_KEY = '';
    env.AI_FALLBACK_ENABLED = true;
    env.AI_MAX_RETRIES = 0;

    const postSpy = vi
      .spyOn(axios, 'post')
      .mockRejectedValueOnce({
        response: { status: 429, headers: {}, data: { error: { message: 'Rate limit exceeded' } } },
        message: 'Too Many Requests',
      })
      .mockResolvedValueOnce({
        data: {
          choices: [{ message: { content: 'OpenRouter free backup answer' }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 30, completion_tokens: 18 },
        },
      });

    const res = await aiRouter.routeChat([{ role: 'user', content: 'Explain middleware' }], {
      taskType: 'code_explanation',
    });

    expect(postSpy).toHaveBeenCalledTimes(2);
    expect(String(postSpy.mock.calls[0][0])).toContain('api.groq.com');
    expect(String(postSpy.mock.calls[1][0])).toContain('openrouter.ai');
    expect(res.providerId).toBe('openrouter');
    expect(res.model).toBe('openrouter/free');
    expect(res.content).toBe('OpenRouter free backup answer');
    expect(res.fallbackUsed).toBe(true);
  });

  it('TEST 4: Groq fails and OpenRouter fails, then Gemini succeeds using x-goog-api-key header', async () => {
    env.GROQ_API_KEY = 'gsk_mock_fail';
    env.OPENROUTER_API_KEY = 'or_mock_fail';
    env.OPENROUTER_MODEL = 'openrouter/free';
    env.GEMINI_API_KEY = 'gem_mock_ok';
    env.GEMINI_MODEL = 'gemini-2.5-flash';
    env.AI_FALLBACK_ENABLED = true;
    env.AI_MAX_RETRIES = 0;

    const postSpy = vi
      .spyOn(axios, 'post')
      .mockRejectedValueOnce({
        response: { status: 503, data: { error: { message: 'Groq unavailable' } } },
        message: 'Service Unavailable',
      })
      .mockRejectedValueOnce({
        response: { status: 502, data: { error: { message: 'OpenRouter bad gateway' } } },
        message: 'Bad Gateway',
      })
      .mockResolvedValueOnce({
        data: {
          candidates: [
            {
              finishReason: 'STOP',
              content: { parts: [{ text: 'Gemini free-tier answer' }] },
            },
          ],
          usageMetadata: { promptTokenCount: 22, candidatesTokenCount: 15 },
        },
      });

    const res = await aiRouter.routeChat(
      [
        { role: 'system', content: 'Be helpful.' },
        { role: 'user', content: 'Debug TypeError' },
      ],
      { taskType: 'code_debugging' },
    );

    expect(postSpy).toHaveBeenCalledTimes(3);
    const geminiUrl = String(postSpy.mock.calls[2][0]);
    const geminiConfig = postSpy.mock.calls[2][2] as { headers?: Record<string, string> };
    expect(geminiUrl).toContain('generativelanguage.googleapis.com');
    expect(geminiUrl).not.toContain('gem_mock_ok'); // Never leak key into query string
    expect(geminiConfig.headers?.['x-goog-api-key']).toBe('gem_mock_ok');
    expect(res.providerId).toBe('gemini');
    expect(res.model).toBe('gemini-2.5-flash');
    expect(res.content).toBe('Gemini free-tier answer');
    expect(res.fallbackUsed).toBe(true);
  });

  it('TEST 5: All configured providers fail cleanly without crashing', async () => {
    env.GROQ_API_KEY = 'gsk_fail';
    env.OPENROUTER_API_KEY = 'or_fail';
    env.GEMINI_API_KEY = 'gem_fail';
    env.AI_FALLBACK_ENABLED = true;
    env.AI_MAX_RETRIES = 0;

    const postSpy = vi.spyOn(axios, 'post').mockRejectedValue({
      response: { status: 503, data: { error: { message: 'Upstream temporarily overloaded' } } },
      message: 'Service Unavailable',
    });

    await expect(aiRouter.routeChat([{ role: 'user', content: 'Hello' }])).rejects.toMatchObject({
      statusCode: 503,
      code: 'AI_ALL_PROVIDERS_UNAVAILABLE',
    });
    expect(postSpy).toHaveBeenCalledTimes(3);
  });

  it('TEST 6: Invalid API key handles auth error without retry loops and rejects 400 prompt errors without failover', async () => {
    env.GROQ_API_KEY = 'gsk_invalid_key';
    env.OPENROUTER_API_KEY = '';
    env.GEMINI_API_KEY = '';
    env.AI_MAX_RETRIES = 2;

    const authSpy = vi.spyOn(axios, 'post').mockRejectedValueOnce({
      response: { status: 401, data: { error: { message: 'Invalid API key' } } },
      message: 'Unauthorized',
    });

    await expect(aiRouter.routeChat([{ role: 'user', content: 'Test auth' }])).rejects.toMatchObject({
      code: 'GROQ_AUTH_ERROR',
    });
    expect(authSpy).toHaveBeenCalledTimes(1);

    // Ordinary 400 bad request should NOT fail over to OpenRouter
    env.GROQ_API_KEY = 'gsk_ok';
    env.OPENROUTER_API_KEY = 'or_ok';
    const badReqSpy = vi.spyOn(axios, 'post').mockRejectedValueOnce({
      response: { status: 400, data: { error: { message: 'Prompt exceeds context limit cleanly' } } },
      message: 'Bad Request',
    });

    await expect(aiRouter.routeChat([{ role: 'user', content: 'Bad prompt' }])).rejects.toMatchObject({
      statusCode: 400,
      code: 'GROQ_BAD_REQUEST',
    });
    expect(badReqSpy).toHaveBeenCalledTimes(1);
  });

  it('TEST 7: All providers unconfigured (missing keys) returns clear user-friendly error without crashing', async () => {
    env.GROQ_API_KEY = '';
    env.OPENROUTER_API_KEY = '';
    env.GEMINI_API_KEY = '';
    env.EXTRA_FREE_PROVIDER_API_KEY = '';

    await expect(aiRouter.routeChat([{ role: 'user', content: 'Help me' }])).rejects.toMatchObject({
      statusCode: 503,
      message: expect.stringMatching(/No free-tier AI provider API key is configured/i),
    });
  });

  it('TEST 8: Free-models-only protection strictly blocks paid or unapproved models', async () => {
    env.AI_FREE_MODELS_ONLY = true;
    env.GROQ_API_KEY = 'gsk_valid';
    env.GROQ_MODEL = 'openai/gpt-4o';

    expect(isFreeModelApproved('openrouter', 'anthropic/claude-3.5-sonnet').approved).toBe(false);
    expect(isFreeModelApproved('openrouter', 'openrouter/free').approved).toBe(true);
    expect(isFreeModelApproved('openrouter', 'meta-llama/llama-3.3-70b-instruct:free').approved).toBe(
      true,
    );
    expect(isFreeModelApproved('gemini', 'gemini-2.5-pro').approved).toBe(false);
    expect(isFreeModelApproved('gemini', 'gemini-2.5-flash').approved).toBe(true);
    expect(() => assertModelAllowed('custom_free', 'my-custom-model')).toThrow(
      /Free-models-only protection blocked/,
    );

    const postSpy = vi.spyOn(axios, 'post');
    await expect(aiRouter.routeChat([{ role: 'user', content: 'Test paid guard' }])).rejects.toMatchObject({
      statusCode: 400,
      code: 'AI_PAID_MODEL_BLOCKED',
    });
    expect(postSpy).not.toHaveBeenCalled();
  });

  it('TEST 9: Provider returning unexpected or empty response payload is handled safely without corruption', async () => {
    env.GROQ_API_KEY = 'gsk_bad_payload';
    env.OPENROUTER_API_KEY = 'or_ok_payload';
    env.OPENROUTER_MODEL = 'openrouter/free';
    env.GEMINI_API_KEY = '';
    env.AI_MAX_RETRIES = 0;

    const postSpy = vi
      .spyOn(axios, 'post')
      // Unexpected format from Groq (missing choices array)
      .mockResolvedValueOnce({ data: { unexpected: 'shape' } })
      // Clean recovery from OpenRouter
      .mockResolvedValueOnce({
        data: {
          choices: [{ message: { content: 'Recovered after malformed upstream payload' } }],
          usage: { prompt_tokens: 10, completion_tokens: 10 },
        },
      });

    const res = await aiRouter.routeChat([{ role: 'user', content: 'Check malformed handling' }]);
    expect(postSpy).toHaveBeenCalledTimes(2);
    expect(res.providerId).toBe('openrouter');
    expect(res.content).toBe('Recovered after malformed upstream payload');
  });

  it('TEST 10: Existing RAG chat and GitHub profile analysis work seamlessly when Groq hits 429 and OpenRouter handles requests', async () => {
    env.AI_PROVIDER = 'groq';
    env.AI_PRIMARY_PROVIDER = 'groq';
    env.GROQ_API_KEY = 'gsk_rag_limit';
    env.GROQ_MODEL = 'openai/gpt-oss-20b';
    env.OPENROUTER_API_KEY = 'or_rag_backup';
    env.OPENROUTER_MODEL = 'openrouter/free';
    env.GEMINI_API_KEY = '';
    env.AI_FALLBACK_ENABLED = true;
    env.AI_MAX_RETRIES = 0;

    const authHeader = { Authorization: 'Bearer demo-multi-provider-e2e' };

    vi.spyOn(githubApiService, 'getUser').mockResolvedValue({
      login: 'failover-dev',
      name: 'Failover Dev',
      bio: 'TypeScript developer',
      public_repos: 1,
      followers: 2,
      following: 1,
      avatar_url: '',
      html_url: 'https://github.com/failover-dev',
    });
    vi.spyOn(githubApiService, 'getUserRepositories').mockResolvedValue([
      {
        id: 88,
        name: 'ts-starter',
        full_name: 'failover-dev/ts-starter',
        owner: { login: 'failover-dev', avatar_url: '' },
        description: 'Express REST API in TypeScript',
        language: 'TypeScript',
        stargazers_count: 10,
        forks_count: 1,
        open_issues_count: 1,
        topics: ['typescript', 'express'],
        updated_at: new Date().toISOString(),
        pushed_at: new Date().toISOString(),
        default_branch: 'main',
      },
    ]);
    vi.spyOn(githubApiService, 'getRepositoryLanguages').mockResolvedValue({ TypeScript: 2048 });
    vi.spyOn(githubApiService, 'getRepositoryCommits').mockResolvedValue([]);
    vi.spyOn(githubApiService, 'searchGitHubIssuesAndPrs').mockResolvedValue({
      total_count: 0,
      items: [],
    });
    vi.spyOn(githubApiService, 'getRepositoryTree').mockResolvedValue({
      sha: 'abc',
      truncated: false,
      tree: [{ path: 'src/app.ts', type: 'blob', size: 200, sha: '1' }],
    });
    vi.spyOn(githubApiService, 'getFileContent').mockResolvedValue(
      'export function health() { return { ok: true }; }',
    );
    vi.spyOn(githubApiService, 'getRepository').mockResolvedValue({
      id: 88,
      name: 'ts-starter',
      full_name: 'failover-dev/ts-starter',
      default_branch: 'main',
    });

    let analyzeDone = false;
    const profileJson = JSON.stringify({
      developerLevel: 'beginner',
      primaryLanguages: ['TypeScript'],
      secondaryLanguages: [],
      technologies: ['Express'],
      confirmedSkills: ['TypeScript'],
      probableSkills: ['REST APIs'],
      skillGaps: ['Unit Testing'],
      recommendedDifficulty: 'beginner',
      analysisConfidence: 0.7,
      aiSummary: 'Generated via OpenRouter failover after Groq quota hit 429.',
    });

    vi.spyOn(axios, 'post').mockImplementation(async (url: string) => {
      if (url.includes('/embeddings')) {
        return { data: { data: [] } };
      }
      if (url.includes('api.groq.com')) {
        throw {
          response: { status: 429, headers: {}, data: { error: { message: 'Groq quota exhausted' } } },
          message: 'Too Many Requests',
        };
      }
      if (url.includes('openrouter.ai')) {
        return {
          data: {
            choices: [
              {
                message: {
                  content: url.includes('chat/completions') && !analyzeDone
                    ? ((analyzeDone = true), profileJson)
                    : 'In src/app.ts, the health function returns { ok: true }.',
                },
              },
            ],
            usage: { prompt_tokens: 40, completion_tokens: 25 },
          },
        };
      }
      throw new Error(`Unexpected axios.post URL in TEST 10: ${url}`);
    });

    const analyzeRes = await request(app)
      .post('/api/developer/analyze')
      .set(authHeader)
      .send({ githubUsername: 'failover-dev' });
    expect(analyzeRes.status).toBe(200);
    expect(analyzeRes.body.data.profile.aiSummary).toContain('OpenRouter failover');

    const chatRes = await request(app)
      .post('/api/ai/chat')
      .set(authHeader)
      .send({
        repositoryFullName: 'failover-dev/ts-starter',
        question: 'What does health() return in src/app.ts?',
      });
    expect(chatRes.status).toBe(200);
    expect(chatRes.body.data.providerUsed).toContain('openrouter');
    expect(chatRes.body.data.answer).toContain('src/app.ts');
  });
});
