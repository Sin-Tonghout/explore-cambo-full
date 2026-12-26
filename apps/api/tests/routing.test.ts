import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';

function createTestApp() {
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
  return createApp(env);
}

describe('POST /api/v1/routing/estimate', () => {
  it('returns honest unavailable status instead of fabricating travel times when unconfigured', async () => {
    const app = createTestApp();
    const res = await request(app)
      .post('/api/v1/routing/estimate')
      .send({
        origin: { latitude: 11.5564, longitude: 104.9282 },
        destination: { latitude: 13.3633, longitude: 103.8564 },
        mode: 'car',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('unavailable');
    expect(res.body.data.durationMinutes).toBeNull();
    expect(res.body.data.distanceKm).toBeNull();
    expect(res.body.data.isEstimate).toBe(true);
    expect(res.body.data.warning).toBeTruthy();
  });

  it('rejects invalid coordinates with 400 VALIDATION_ERROR', async () => {
    const app = createTestApp();
    const res = await request(app)
      .post('/api/v1/routing/estimate')
      .send({
        origin: { latitude: 99, longitude: 104.9282 },
        destination: { latitude: 13.3633, longitude: 103.8564 },
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
