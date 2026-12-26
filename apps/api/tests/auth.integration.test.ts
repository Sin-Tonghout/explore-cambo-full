import { config } from 'dotenv';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { hashSessionToken, SESSION_COOKIE_NAME } from '../src/modules/auth/session-token.js';
import { createPrismaClient, type DbClient } from '../src/shared/prisma.js';

config({ path: resolve(import.meta.dirname, '../../../.env') });

const databaseUrl = process.env.DATABASE_URL;
const runIntegration = Boolean(databaseUrl && process.env.RUN_DB_TESTS === '1');

function extractCookieValue(setCookies: string[] | string | undefined, name: string): string {
  const list = Array.isArray(setCookies) ? setCookies : setCookies ? [setCookies] : [];
  const match = list.find((cookie) => cookie.startsWith(`${name}=`));
  if (!match) return '';
  return match.split(';')[0]?.slice(name.length + 1) ?? '';
}

describe.skipIf(!runIntegration)('auth & users integration (MySQL)', () => {
  let prisma: DbClient;
  const createdUserIds: string[] = [];
  const testRunId = randomUUID().slice(0, 8);
  const testEmail = `it-${testRunId}@example.com`;
  const testPassword = 'Cambodia-Travel-Password-2026!';
  const csrfSecret = 'integration-test-csrf-secret-min-32-chars';

  beforeAll(() => {
    prisma = createPrismaClient(databaseUrl!);
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.auditLog.deleteMany({ where: { actorId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
  });

  function buildApp(authRateLimitMax = 50) {
    const env = loadEnv({
      NODE_ENV: 'test',
      API_PORT: '4000',
      API_HOST: '127.0.0.1',
      API_PUBLIC_URL: 'http://localhost:4000',
      WEB_ORIGIN: 'http://localhost:3000',
      LOG_LEVEL: 'error',
      COOKIE_SECURE: 'false',
      COOKIE_SAME_SITE: 'lax',
      DATABASE_URL: databaseUrl,
      CSRF_SECRET: csrfSecret,
    });
    return createApp(env, { prisma, csrfSecret, authRateLimitMax });
  }

  async function fetchCsrf(agent: ReturnType<typeof request>) {
    const res = await agent.get('/api/v1/auth/csrf');
    expect(res.status).toBe(200);
    const token = res.body.data.csrfToken as string;
    const cookie = `ec_csrf=${extractCookieValue(res.headers['set-cookie'], 'ec_csrf')}`;
    return { token, cookie };
  }

  it('rejects state-changing auth requests without a valid CSRF token', async () => {
    const app = buildApp();
    const res = await request(app).post('/api/v1/auth/register').send({
      email: testEmail,
      password: testPassword,
      displayName: 'Test Traveler',
    });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('registers, hashes session token, updates profile, rotates on login, and revokes on logout', async () => {
    const app = buildApp();
    const csrf = await fetchCsrf(request(app));

    // Register
    const regRes = await request(app)
      .post('/api/v1/auth/register')
      .set('Cookie', csrf.cookie)
      .set('x-csrf-token', csrf.token)
      .send({
        email: `  ${testEmail.toUpperCase()} `,
        password: testPassword,
        displayName: 'Sokha Test',
      });

    expect(regRes.status).toBe(201);
    expect(regRes.body.data.email).toBe(testEmail);
    expect(regRes.body.data.roles).toEqual(['traveler']);
    expect(regRes.body.data.passwordHash).toBeUndefined();
    createdUserIds.push(regRes.body.data.id as string);

    const setCookies = regRes.headers['set-cookie'];
    const rawSessionCookieHeader = Array.isArray(setCookies) ? setCookies[0] : setCookies;
    expect(rawSessionCookieHeader).toMatch(/HttpOnly/i);
    expect(rawSessionCookieHeader).toMatch(/SameSite=Lax/i);

    const regToken = extractCookieValue(setCookies, SESSION_COOKIE_NAME);
    expect(regToken.length).toBeGreaterThan(20);

    // Ensure DB stores ONLY the hashed token, never the raw token
    const storedSession = await prisma.session.findUnique({
      where: { tokenHash: hashSessionToken(regToken) },
    });
    expect(storedSession).not.toBeNull();
    const rawMatch = await prisma.session.findUnique({ where: { tokenHash: regToken } });
    expect(rawMatch).toBeNull();

    // Duplicate email rejected with 409
    const dupRes = await request(app)
      .post('/api/v1/auth/register')
      .set('Cookie', csrf.cookie)
      .set('x-csrf-token', csrf.token)
      .send({
        email: testEmail,
        password: testPassword,
        displayName: 'Duplicate',
      });
    expect(dupRes.status).toBe(409);

    // Unauthenticated /users/me rejected
    const unauthMe = await request(app).get('/api/v1/users/me');
    expect(unauthMe.status).toBe(401);

    // Authenticated /users/me succeeds
    const meRes = await request(app)
      .get('/api/v1/users/me')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${regToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.email).toBe(testEmail);

    // Rejects privilege escalation fields via strict schema
    const escalateRes = await request(app)
      .patch('/api/v1/users/me')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${regToken}`, csrf.cookie])
      .set('x-csrf-token', csrf.token)
      .send({ displayName: 'Hacker', roles: ['admin'] });
    expect(escalateRes.status).toBe(400);

    // Valid profile update
    const patchRes = await request(app)
      .patch('/api/v1/users/me')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${regToken}`, csrf.cookie])
      .set('x-csrf-token', csrf.token)
      .send({ displayName: 'Sokha Updated', username: `sokha_${testRunId}` });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.displayName).toBe('Sokha Updated');
    expect(patchRes.body.data.username).toBe(`sokha_${testRunId}`);

    // Generic 401 on wrong password and unknown email
    const badPassRes = await request(app)
      .post('/api/v1/auth/login')
      .set('Cookie', csrf.cookie)
      .set('x-csrf-token', csrf.token)
      .send({ email: testEmail, password: 'wrong-password-attempt' });
    const unknownEmailRes = await request(app)
      .post('/api/v1/auth/login')
      .set('Cookie', csrf.cookie)
      .set('x-csrf-token', csrf.token)
      .send({ email: `missing-${testRunId}@example.com`, password: 'wrong-password-attempt' });
    expect(badPassRes.status).toBe(401);
    expect(unknownEmailRes.status).toBe(401);
    expect(badPassRes.body.error.message).toBe(unknownEmailRes.body.error.message);

    // Valid login rotates previous session token
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${regToken}`, csrf.cookie])
      .set('x-csrf-token', csrf.token)
      .send({ email: testEmail, password: testPassword });
    expect(loginRes.status).toBe(200);

    const newToken = extractCookieValue(loginRes.headers['set-cookie'], SESSION_COOKIE_NAME);
    expect(newToken).not.toBe(regToken);

    const oldTokenMe = await request(app)
      .get('/api/v1/users/me')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${regToken}`);
    expect(oldTokenMe.status).toBe(401);

    const newTokenMe = await request(app)
      .get('/api/v1/users/me')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${newToken}`);
    expect(newTokenMe.status).toBe(200);

    // Expired session rejected
    const expiredSession = await prisma.session.findUnique({
      where: { tokenHash: hashSessionToken(newToken) },
    });
    await prisma.session.update({
      where: { id: expiredSession!.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    const expiredMe = await request(app)
      .get('/api/v1/users/me')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${newToken}`);
    expect(expiredMe.status).toBe(401);

    // Restore expiry briefly to verify logout revokes session
    await prisma.session.update({
      where: { id: expiredSession!.id },
      data: { expiresAt: new Date(Date.now() + 60_000) },
    });

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${newToken}`, csrf.cookie])
      .set('x-csrf-token', csrf.token);
    expect(logoutRes.status).toBe(204);

    const afterLogoutMe = await request(app)
      .get('/api/v1/users/me')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${newToken}`);
    expect(afterLogoutMe.status).toBe(401);
  });

  it('enforces auth rate limiting with 429 RATE_LIMITED', async () => {
    const app = buildApp(2);
    const csrf = await fetchCsrf(request(app));

    const attempt = () =>
      request(app)
        .post('/api/v1/auth/login')
        .set('Cookie', csrf.cookie)
        .set('x-csrf-token', csrf.token)
        .send({ email: `rl-${testRunId}@example.com`, password: 'wrong' });

    await attempt();
    await attempt();
    const limited = await attempt();
    expect(limited.status).toBe(429);
    expect(limited.body.error.code).toBe('RATE_LIMITED');
  });
});
