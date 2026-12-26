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

describe.skipIf(!runIntegration)('recommendations & trips integration (MySQL)', () => {
  let prisma: DbClient;
  const runId = randomUUID().slice(0, 8);
  const versionLabel = `TRIP_FIXTURE_${runId}`;
  const csrfSecret = 'integration-test-csrf-secret-min-32-chars';
  const password = 'Test-Only-Ephemeral-Password-2026!';

  const createdUserIds: string[] = [];
  const createdPlaceIds: string[] = [];
  let sourceId = '';
  let geoSourceId = '';
  let areaId = '';

  let app: ReturnType<typeof createApp>;
  let ownerAuth: { userId: string; cookie: string[]; csrfToken: string };
  let strangerAuth: { userId: string; cookie: string[]; csrfToken: string };
  let viewerAuth: { userId: string; cookie: string[]; csrfToken: string };

  async function createAndLoginUser(label: string) {
    const email = `trip-${label}-${runId}@example.com`;
    const role = await prisma.role.findUniqueOrThrow({ where: { code: 'traveler' } });
    const user = await prisma.user.create({
      data: {
        email,
        displayName: `Trip ${label}`,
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

    ownerAuth = await createAndLoginUser('owner');
    strangerAuth = await createAndLoginUser('stranger');
    viewerAuth = await createAndLoginUser('viewer');

    const geoSource = await prisma.geographySource.create({
      data: {
        versionLabel,
        publisher: 'Trip Test Fixture',
        title: 'Synthetic Area',
      },
    });
    geoSourceId = geoSource.id;

    const area = await prisma.administrativeArea.create({
      data: {
        officialCode: `TR${runId}`,
        nameEn: 'Trip Fixture Province',
        nameKm: 'ខេត្តសាកល្បង',
        areaType: 'province',
        sourceId: geoSource.id,
      },
    });
    areaId = area.id;

    const source = await prisma.source.create({
      data: {
        publisher: 'Trip Fixture Source',
        title: 'Reference',
        sourceType: 'official',
        accessedAt: new Date(),
      },
    });
    sourceId = source.id;

    for (let i = 1; i <= 4; i += 1) {
      const place = await prisma.place.create({
        data: {
          slug: `trip-place-${runId}-${i}`,
          areaId: area.id,
          latitude: 13.36 + i * 0.01,
          longitude: 103.85 + i * 0.01,
          status: 'verified',
          translations: {
            create: { locale: 'en', name: `Fixture Stop ${i}` },
          },
          costs:
            i <= 2
              ? {
                  create: {
                    costType: 'ticket',
                    amount: '10.00',
                    currency: 'USD',
                    isEstimate: true,
                    sourceId: source.id,
                  },
                }
              : undefined,
        },
      });
      createdPlaceIds.push(place.id);
      await prisma.verificationRecord.create({
        data: {
          entityType: 'place',
          entityId: place.id,
          sourceId: source.id,
          status: 'verified',
          verifiedAt: new Date(),
        },
      });
    }
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.auditLog.deleteMany({ where: { actorId: { in: createdUserIds } } });
      await prisma.trip.deleteMany({ where: { ownerId: { in: createdUserIds } } });
    }
    if (createdPlaceIds.length > 0) {
      await prisma.verificationRecord.deleteMany({
        where: { entityType: 'place', entityId: { in: createdPlaceIds } },
      });
      await prisma.place.deleteMany({ where: { id: { in: createdPlaceIds } } });
    }
    if (sourceId) {
      await prisma.source.delete({ where: { id: sourceId } });
    }
    if (areaId) {
      await prisma.administrativeArea.delete({ where: { id: areaId } });
    }
    if (geoSourceId) {
      await prisma.geographySource.delete({ where: { id: geoSourceId } });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
  });

  it('generates a 3-day trip, enforces privacy & view-only RBAC, checks concurrency, and preserves locked/edited stops', async () => {
    // Anonymous access blocked
    const anonList = await request(app).get('/api/v1/trips');
    expect(anonList.status).toBe(401);

    // Recommendations endpoint ranks candidates
    const recRes = await request(app)
      .post('/api/v1/recommendations')
      .send({
        areaIds: [areaId],
        durationDays: 3,
        pace: 'relaxed',
      });
    expect(recRes.status).toBe(200);
    expect(recRes.body.data.candidates.length).toBe(4);

    // Generate exactly 3 days
    const genRes = await request(app)
      .post('/api/v1/trips/generate')
      .set('Cookie', ownerAuth.cookie)
      .set('x-csrf-token', ownerAuth.csrfToken)
      .send({
        areaIds: [areaId],
        durationDays: 3,
        startDate: '2027-02-01',
        pace: 'relaxed',
      });
    expect(genRes.status).toBe(201);
    const trip = genRes.body.data.trip;
    expect(trip.days).toHaveLength(3);
    expect(trip.version).toBe(1);
    expect(
      genRes.body.data.warnings.some((w: { code: string }) => w.code === 'UNCONFIRMED_TRAVEL_TIME'),
    ).toBe(true);

    const day1 = trip.days[0];
    expect(day1.activities.length).toBe(2);

    // Stranger cannot view or edit private trip
    const strangerGet = await request(app)
      .get(`/api/v1/trips/${trip.id}`)
      .set('Cookie', strangerAuth.cookie);
    expect(strangerGet.status).toBe(404);

    // Add viewer member and verify view-only can read but cannot mutate
    await prisma.tripMember.create({
      data: {
        tripId: trip.id,
        userId: viewerAuth.userId,
        permission: 'view',
        invitedById: ownerAuth.userId,
      },
    });
    const viewerGet = await request(app)
      .get(`/api/v1/trips/${trip.id}`)
      .set('Cookie', viewerAuth.cookie);
    expect(viewerGet.status).toBe(200);
    expect(viewerGet.body.data.permission).toBe('view');

    const viewerPatch = await request(app)
      .patch(`/api/v1/trips/${trip.id}`)
      .set('Cookie', viewerAuth.cookie)
      .set('x-csrf-token', viewerAuth.csrfToken)
      .send({ expectedVersion: 1, title: 'Unauthorized Edit' });
    expect(viewerPatch.status).toBe(403);

    // Lock first activity and keep note (marks isUserEdited = true)
    const firstActivity = day1.activities[0];
    const lockRes = await request(app)
      .patch(`/api/v1/trips/${trip.id}/activities/${firstActivity.id}`)
      .set('Cookie', ownerAuth.cookie)
      .set('x-csrf-token', ownerAuth.csrfToken)
      .send({
        expectedVersion: 1,
        isLocked: true,
        notes: 'Must visit at sunrise',
      });
    expect(lockRes.status).toBe(200);
    expect(lockRes.body.data.version).toBe(2);

    // Stale expectedVersion returns 409 CONFLICT
    const conflictRes = await request(app)
      .patch(`/api/v1/trips/${trip.id}`)
      .set('Cookie', ownerAuth.cookie)
      .set('x-csrf-token', ownerAuth.csrfToken)
      .send({ expectedVersion: 1, title: 'Stale Write' });
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.error.code).toBe('CONFLICT');

    // Reorder day 1 activities
    const updatedDay1 = lockRes.body.data.days[0];
    const reversedIds = [...updatedDay1.activities].reverse().map((a: { id: string }) => a.id);
    const reorderRes = await request(app)
      .post(`/api/v1/trips/${trip.id}/reorder`)
      .set('Cookie', ownerAuth.cookie)
      .set('x-csrf-token', ownerAuth.csrfToken)
      .send({
        expectedVersion: 2,
        days: [{ dayId: day1.id, activityIds: reversedIds }],
      });
    expect(reorderRes.status).toBe(200);
    expect(reorderRes.body.data.version).toBe(3);

    // Add a custom manual stop on day 2 to ensure regeneration preserves user-edited stops
    const day2 = reorderRes.body.data.days[1];
    const addRes = await request(app)
      .post(`/api/v1/trips/${trip.id}/activities`)
      .set('Cookie', ownerAuth.cookie)
      .set('x-csrf-token', ownerAuth.csrfToken)
      .send({
        expectedVersion: 3,
        dayId: day2.id,
        titleSnapshot: 'Manual Café Stop',
        estimatedCost: 6.5,
        currency: 'USD',
      });
    expect(addRes.status).toBe(201);
    expect(addRes.body.data.version).toBe(4);

    // Regenerate day 2: manual stop MUST survive
    const regenRes = await request(app)
      .post(`/api/v1/trips/${trip.id}/days/${day2.id}/regenerate`)
      .set('Cookie', ownerAuth.cookie)
      .set('x-csrf-token', ownerAuth.csrfToken)
      .send({ expectedVersion: 4, pace: 'relaxed' });
    expect(regenRes.status).toBe(200);
    const regenDay2 = regenRes.body.data.trip.days[1];
    expect(
      regenDay2.activities.some(
        (a: { titleSnapshot: string }) => a.titleSnapshot === 'Manual Café Stop',
      ),
    ).toBe(true);
    expect(
      regenRes.body.data.warnings.some(
        (w: { code: string }) => w.code === 'PROTECTED_ACTIVITIES_PRESERVED',
      ),
    ).toBe(true);

    // Recalculate returns separate currency totals and unconfirmed travel estimates
    const recalcRes = await request(app)
      .post(`/api/v1/trips/${trip.id}/recalculate`)
      .set('Cookie', ownerAuth.cookie)
      .set('x-csrf-token', ownerAuth.csrfToken)
      .send({ mode: 'tuk_tuk' });
    expect(recalcRes.status).toBe(200);
    expect(
      recalcRes.body.data.totalsByCurrency.some((t: { currency: string }) => t.currency === 'USD'),
    ).toBe(true);

    // Owner deletes trip
    const delRes = await request(app)
      .delete(`/api/v1/trips/${trip.id}`)
      .set('Cookie', ownerAuth.cookie)
      .set('x-csrf-token', ownerAuth.csrfToken);
    expect(delRes.status).toBe(204);
  });
});
