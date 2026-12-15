import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { getAIStatusConfig } from '../src/config/aiConfig';
import { env } from '../src/config/env';
import {
  getFirestoreDiagnostics,
  verifyFirestoreConnection,
} from '../src/config/firebaseAdmin';

const app = createApp();

describe('Deployment Health, Firestore Verification & Production Validation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('serves GET / and HEAD / cleanly without 404 warnings', async () => {
    const getRoot = await request(app).get('/');
    expect(getRoot.status).toBe(200);
    expect(getRoot.body.success).toBe(true);
    expect(getRoot.body.service).toBe('OpenSource Compass API');
    expect(getRoot.body.health).toBe('/health');

    const headRoot = await request(app).head('/');
    expect(headRoot.status).toBe(200);
  });

  it('serves GET /health, HEAD /health, GET /api/health, and HEAD /api/health', async () => {
    const getHealth = await request(app).get('/health');
    expect(getHealth.status).toBe(200);
    expect(getHealth.body.success).toBe(true);
    expect(getHealth.body.data.status).toBe('ok');
    expect(getHealth.body.data).toHaveProperty('database');
    expect(getHealth.body.data).toHaveProperty('integrations');
    expect(JSON.stringify(getHealth.body)).not.toContain('GROQ_API_KEY');
    expect(JSON.stringify(getHealth.body)).not.toContain('PRIVATE KEY');

    const headHealth = await request(app).head('/health');
    expect(headHealth.status).toBe(200);

    const getApiHealth = await request(app).get('/api/health');
    expect(getApiHealth.status).toBe(200);
    expect(getApiHealth.body.data.status).toBe('ok');

    const headApiHealth = await request(app).head('/api/health');
    expect(headApiHealth.status).toBe(200);
  });

  it('does not claim Firestore is verified solely from Firebase Admin init when unconfigured', async () => {
    const diag = getFirestoreDiagnostics();
    expect(diag.verified).toBe(false);
    expect(diag.persistenceMode).toBe('in-memory-fallback');

    const verifyResult = await verifyFirestoreConnection({ force: true });
    expect(verifyResult.verified).toBe(false);
    expect(verifyResult.persistenceMode).toBe('in-memory-fallback');

    // Verify real write -> read -> delete diagnostic flow against a Firestore mock
    let writtenPayload: Record<string, unknown> | null = null;
    const deleteSpy = vi.fn().mockResolvedValue(undefined);
    const mockFirestore = {
      collection: vi.fn().mockReturnValue({
        doc: vi.fn().mockReturnValue({
          set: vi.fn().mockImplementation(async (data: Record<string, unknown>) => {
            writtenPayload = data;
          }),
          get: vi.fn().mockImplementation(async () => ({
            exists: Boolean(writtenPayload),
            data: () => writtenPayload,
          })),
          delete: deleteSpy,
        }),
      }),
    } as any;

    const okResult = await verifyFirestoreConnection({
      force: true,
      firestoreOverride: mockFirestore,
    });
    expect(okResult.verified).toBe(true);
    expect(okResult.persistenceMode).toBe('firestore');
    expect(deleteSpy).toHaveBeenCalledTimes(1);

    // Verify cleanup still executes when Firestore fails during read-back
    const failDeleteSpy = vi.fn().mockResolvedValue(undefined);
    const failingFirestore = {
      collection: vi.fn().mockReturnValue({
        doc: vi.fn().mockReturnValue({
          set: vi.fn().mockResolvedValue(undefined),
          get: vi.fn().mockRejectedValue(new Error('PERMISSION_DENIED: missing db')),
          delete: failDeleteSpy,
        }),
      }),
    } as any;

    const failResult = await verifyFirestoreConnection({
      force: true,
      firestoreOverride: failingFirestore,
    });
    expect(failResult.verified).toBe(false);
    expect(failResult.persistenceMode).toBe('in-memory-fallback');
    expect(failResult.error).toContain('PERMISSION_DENIED');
    expect(failDeleteSpy).toHaveBeenCalledTimes(1);
  });

  it('returns HTTP 503 on /health when NODE_ENV=production lacks verified Firestore or Groq config', async () => {
    const prevNodeEnv = env.NODE_ENV;
    env.NODE_ENV = 'production';
    try {
      const unhealthyRes = await request(app).get('/health');
      expect(unhealthyRes.status).toBe(503);
      expect(unhealthyRes.body.success).toBe(false);
      expect(unhealthyRes.body.data.status).toBe('unhealthy');
    } finally {
      env.NODE_ENV = prevNodeEnv;
    }
  });

  it('verifies CORS allowlist headers, Groq status without leaking secrets, and auth/persistence routes', async () => {
    const allowedOrigin = env.FRONTEND_URL.split(',')[0].trim();
    const corsRes = await request(app)
      .get('/health')
      .set('Origin', allowedOrigin);
    expect(corsRes.status).toBe(200);
    expect(corsRes.headers['access-control-allow-origin']).toBe(allowedOrigin);
    expect(corsRes.headers['access-control-allow-credentials']).toBe('true');

    const aiConfig = getAIStatusConfig();
    expect(aiConfig).toHaveProperty('activeProvider');
    expect(aiConfig).toHaveProperty('model');
    expect(aiConfig).toHaveProperty('baseUrl');
    expect(JSON.stringify(aiConfig)).not.toContain('gsk_');

    // Verify private route auth enforcement and persistence round-trip
    const unauth = await request(app).get('/api/contributions');
    expect(unauth.status).toBe(401);

    const authHeader = { Authorization: 'Bearer demo-prod-check-user' };
    const created = await request(app)
      .post('/api/contributions/saved-repositories')
      .set(authHeader)
      .send({
        repositoryId: 99123,
        fullName: 'vercel/next.js',
        repositoryUrl: 'https://github.com/vercel/next.js',
      });
    expect(created.status).toBe(201);

    const fetched = await request(app).get('/api/contributions').set(authHeader);
    expect(fetched.status).toBe(200);
    expect(
      fetched.body.data.savedRepositories.some((r: { fullName: string }) => r.fullName === 'vercel/next.js')
    ).toBe(true);
  });
});
