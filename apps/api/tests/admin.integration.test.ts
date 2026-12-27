import { config } from 'dotenv';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { hashPassword } from '../src/modules/auth/password.js';
import { SESSION_COOKIE_NAME } from '../src/modules/auth/session-token.js';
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

describe.skipIf(!runIntegration)(
  'admin dashboard, users/roles, media & logs integration (MySQL)',
  () => {
    let prisma: DbClient;
    const runId = randomUUID().slice(0, 8);
    const csrfSecret = 'integration-test-csrf-secret-min-32-chars';
    const password = 'Test-Only-Ephemeral-Password-2026!';

    const createdUserIds: string[] = [];
    let mediaId = '';
    let app: ReturnType<typeof createApp>;

    let travelerAuth: { userId: string; cookie: string[]; csrfToken: string };
    let moderatorAuth: { userId: string; cookie: string[]; csrfToken: string };
    let adminAuth: { userId: string; cookie: string[]; csrfToken: string };

    async function createAndLoginUser(label: string, roleCode: 'traveler' | 'moderator' | 'admin') {
      const email = `adm-${label}-${runId}@example.com`;
      const role = await prisma.role.findUniqueOrThrow({ where: { code: roleCode } });
      const user = await prisma.user.create({
        data: {
          email,
          displayName: `AdminTest ${label}`,
          passwordHash: await hashPassword(password),
          status: 'active',
          roles: { create: { roleId: role.id } },
        },
      });
      createdUserIds.push(user.id);

      const csrfRes = await request(app).get('/api/v1/auth/csrf');
      const csrfToken = csrfRes.body.data.csrfToken as string;
      const csrfCookie = `ec_csrf=${extractCookieValue(csrfRes.headers['set-cookie'], 'ec_csrf')}`;

      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .set('Cookie', csrfCookie)
        .set('x-csrf-token', csrfToken)
        .send({ email, password });
      expect(loginRes.status).toBe(200);

      const sessionToken = extractCookieValue(loginRes.headers['set-cookie'], SESSION_COOKIE_NAME);
      return {
        userId: user.id,
        cookie: [`${SESSION_COOKIE_NAME}=${sessionToken}`, csrfCookie],
        csrfToken,
      };
    }

    beforeAll(async () => {
      prisma = createPrismaClient(databaseUrl!);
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
      app = createApp(env, { prisma, csrfSecret, authRateLimitMax: 50 });

      travelerAuth = await createAndLoginUser('traveler', 'traveler');
      moderatorAuth = await createAndLoginUser('moderator', 'moderator');
      adminAuth = await createAndLoginUser('admin', 'admin');

      const media = await prisma.media.create({
        data: {
          storageKey: `test/${runId}/photo.jpg`,
          originalFilename: 'photo.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 12345,
          rightsStatus: 'pending_review',
          uploadedById: adminAuth.userId,
        },
      });
      mediaId = media.id;
    });

    afterAll(async () => {
      if (mediaId) {
        await prisma.media.delete({ where: { id: mediaId } });
      }
      if (createdUserIds.length > 0) {
        await prisma.auditLog.deleteMany({ where: { actorId: { in: createdUserIds } } });
        await prisma.moderationLog.deleteMany({ where: { moderatorId: { in: createdUserIds } } });
        await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
      }
      await prisma.$disconnect();
    });

    it('enforces strict RBAC between traveler, moderator, and admin endpoints', async () => {
      // Traveler blocked on every admin route
      expect(
        (await request(app).get('/api/v1/admin/overview').set('Cookie', travelerAuth.cookie))
          .status,
      ).toBe(403);
      expect(
        (await request(app).get('/api/v1/admin/users').set('Cookie', travelerAuth.cookie)).status,
      ).toBe(403);
      expect(
        (await request(app).get('/api/v1/admin/audit-logs').set('Cookie', travelerAuth.cookie))
          .status,
      ).toBe(403);
      expect(
        (await request(app).get('/api/v1/admin/media').set('Cookie', travelerAuth.cookie)).status,
      ).toBe(403);

      // Moderator can read overview, media, and moderation logs...
      expect(
        (await request(app).get('/api/v1/admin/overview').set('Cookie', moderatorAuth.cookie))
          .status,
      ).toBe(200);
      expect(
        (await request(app).get('/api/v1/admin/media').set('Cookie', moderatorAuth.cookie)).status,
      ).toBe(200);
      expect(
        (
          await request(app)
            .get('/api/v1/admin/moderation/logs')
            .set('Cookie', moderatorAuth.cookie)
        ).status,
      ).toBe(200);

      // ...but cannot manage users, roles, audit logs, or exchange rates
      expect(
        (await request(app).get('/api/v1/admin/users').set('Cookie', moderatorAuth.cookie)).status,
      ).toBe(403);
      expect(
        (
          await request(app)
            .post(`/api/v1/admin/users/${travelerAuth.userId}/roles`)
            .set('Cookie', moderatorAuth.cookie)
            .set('x-csrf-token', moderatorAuth.csrfToken)
            .send({ role: 'moderator' })
        ).status,
      ).toBe(403);
      expect(
        (await request(app).get('/api/v1/admin/audit-logs').set('Cookie', moderatorAuth.cookie))
          .status,
      ).toBe(403);
      expect(
        (
          await request(app)
            .post('/api/v1/admin/exchange-rates')
            .set('Cookie', moderatorAuth.cookie)
            .set('x-csrf-token', moderatorAuth.csrfToken)
            .send({
              baseCurrency: 'USD',
              quoteCurrency: 'KHR',
              rate: 4000,
              source: 'Unauthorized Attempt',
              effectiveDate: '2026-12-27',
            })
        ).status,
      ).toBe(403);
    });

    it('serves overview stats, manages roles safely with audit logs, and gates media rights clearance', async () => {
      const overviewRes = await request(app)
        .get('/api/v1/admin/overview')
        .set('Cookie', adminAuth.cookie);
      expect(overviewRes.status).toBe(200);
      expect(overviewRes.body.data.usersCount).toBeGreaterThanOrEqual(3);
      expect(overviewRes.body.data.mediaPendingReview).toBeGreaterThanOrEqual(1);
      expect(typeof overviewRes.body.data.placesByStatus.verified).toBe('number');

      // Admin lists users filtered by runId
      const usersRes = await request(app)
        .get(`/api/v1/admin/users?q=${runId}`)
        .set('Cookie', adminAuth.cookie);
      expect(usersRes.status).toBe(200);
      expect(usersRes.body.data).toHaveLength(3);

      // Admin assigns moderator role to traveler
      const assignRes = await request(app)
        .post(`/api/v1/admin/users/${travelerAuth.userId}/roles`)
        .set('Cookie', adminAuth.cookie)
        .set('x-csrf-token', adminAuth.csrfToken)
        .send({ role: 'moderator' });
      expect(assignRes.status).toBe(200);
      expect(assignRes.body.data.roles).toContain('moderator');

      // Admin cannot remove own admin role
      const selfDemoteRes = await request(app)
        .delete(`/api/v1/admin/users/${adminAuth.userId}/roles/admin`)
        .set('Cookie', adminAuth.cookie)
        .set('x-csrf-token', adminAuth.csrfToken);
      expect(selfDemoteRes.status).toBe(422);

      // Admin removes moderator role from traveler
      const removeRes = await request(app)
        .delete(`/api/v1/admin/users/${travelerAuth.userId}/roles/moderator`)
        .set('Cookie', adminAuth.cookie)
        .set('x-csrf-token', adminAuth.csrfToken);
      expect(removeRes.status).toBe(200);
      expect(removeRes.body.data.roles).not.toContain('moderator');

      // Media clearance blocked without license and attribution
      const badClearRes = await request(app)
        .patch(`/api/v1/admin/media/${mediaId}`)
        .set('Cookie', adminAuth.cookie)
        .set('x-csrf-token', adminAuth.csrfToken)
        .send({ rightsStatus: 'cleared' });
      expect(badClearRes.status).toBe(422);

      // Media clearance succeeds with license and attribution
      const clearRes = await request(app)
        .patch(`/api/v1/admin/media/${mediaId}`)
        .set('Cookie', adminAuth.cookie)
        .set('x-csrf-token', adminAuth.csrfToken)
        .send({
          rightsStatus: 'cleared',
          creator: 'Test Photographer',
          license: 'CC BY 4.0',
          attribution: 'Photo by Test Photographer (CC BY 4.0)',
        });
      expect(clearRes.status).toBe(200);
      expect(clearRes.body.data.rightsStatus).toBe('cleared');

      // Admin audit logs include our role & media actions
      const auditRes = await request(app)
        .get('/api/v1/admin/audit-logs?pageSize=20')
        .set('Cookie', adminAuth.cookie);
      expect(auditRes.status).toBe(200);
      const actions = auditRes.body.data.map((log: { action: string }) => log.action);
      expect(actions).toContain('user.role_assigned');
      expect(actions).toContain('user.role_removed');
      expect(actions).toContain('media.rights_updated');
    });
  },
);
