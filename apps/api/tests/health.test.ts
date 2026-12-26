import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';

function createTestApp(checkDatabase?: () => Promise<boolean>) {
  const env = loadEnv({
    NODE_ENV: 'test',
    API_PORT: '4000',
    API_HOST: '127.0.0.1',
    API_PUBLIC_URL: 'http://localhost:4000',
    WEB_ORIGIN: 'http://localhost:3000',
    LOG_LEVEL: 'error',
    COOKIE_SECURE: 'false',
    COOKIE_SAME_SITE: 'lax',
  });
  return createApp(env, { checkDatabase });
}

describe('GET /api/v1/health', () => {
  it('returns connected database status when health probe succeeds', async () => {
    const app = createTestApp(async () => true);
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.database.status).toBe('connected');
  });

  it('returns 503 degraded status when database health probe fails', async () => {
    const app = createTestApp(async () => {
      throw new Error('connection refused');
    });
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(503);
    expect(res.body.data.status).toBe('degraded');
    expect(res.body.data.database.status).toBe('unreachable');
  });

  it('returns consistent success envelope with requestId and security headers', async () => {
    const app = createTestApp();
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBeTruthy();
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.service).toBe('explore-cambo-api');
    expect(res.body.data.database.status).toBe('not_configured');
    expect(res.body.meta.requestId).toBe(res.headers['x-request-id']);
  });

  it('preserves a safe incoming x-request-id header', async () => {
    const app = createTestApp();
    const res = await request(app).get('/api/v1/health').set('x-request-id', 'trace-abc-123');

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBe('trace-abc-123');
    expect(res.body.meta.requestId).toBe('trace-abc-123');
  });

  it('returns consistent NOT_FOUND envelope for unknown routes', async () => {
    const app = createTestApp();
    const res = await request(app).get('/api/v1/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
  });

  it('rejects malformed JSON with BAD_REQUEST envelope without leaking stack trace', async () => {
    const app = createTestApp();
    const res = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{bad-json');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.stack).toBeUndefined();
  });
});

describe('loadEnv', () => {
  it('fails fast in production when secrets or COOKIE_SECURE are missing', () => {
    expect(() =>
      loadEnv({
        NODE_ENV: 'production',
        COOKIE_SECURE: 'false',
      }),
    ).toThrow(/COOKIE_SECURE/);
  });
});
