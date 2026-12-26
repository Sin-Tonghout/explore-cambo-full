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

describe.skipIf(!runIntegration)('geography, places & admin integration (MySQL)', () => {
  let prisma: DbClient;
  const runId = randomUUID().slice(0, 8);
  const versionLabel = `TEST_FIXTURE_${runId}`;
  const csrfSecret = 'integration-test-csrf-secret-min-32-chars';
  const password = 'Test-Only-Ephemeral-Password-2026!';

  const createdUserIds: string[] = [];
  const createdPlaceIds: string[] = [];
  const createdCategoryIds: string[] = [];
  const createdSourceIds: string[] = [];

  let app: ReturnType<typeof createApp>;
  let travelerAuth: { cookie: string[]; csrfToken: string };
  let moderatorAuth: { cookie: string[]; csrfToken: string };
  let adminAuth: { cookie: string[]; csrfToken: string };

  async function createAndLoginUser(roleCode: 'traveler' | 'moderator' | 'admin') {
    const email = `gp-${roleCode}-${runId}@example.com`;
    const role = await prisma.role.findUniqueOrThrow({ where: { code: roleCode } });
    const user = await prisma.user.create({
      data: {
        email,
        displayName: `Test ${roleCode}`,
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

    travelerAuth = await createAndLoginUser('traveler');
    moderatorAuth = await createAndLoginUser('moderator');
    adminAuth = await createAndLoginUser('admin');
  });

  afterAll(async () => {
    if (createdPlaceIds.length > 0) {
      await prisma.verificationRecord.deleteMany({
        where: { entityType: 'place', entityId: { in: createdPlaceIds } },
      });
      await prisma.place.deleteMany({ where: { id: { in: createdPlaceIds } } });
    }
    if (createdCategoryIds.length > 0) {
      await prisma.category.deleteMany({ where: { id: { in: createdCategoryIds } } });
    }
    if (createdSourceIds.length > 0) {
      await prisma.source.deleteMany({ where: { id: { in: createdSourceIds } } });
    }
    const geoSource = await prisma.geographySource.findUnique({ where: { versionLabel } });
    if (geoSource) {
      // Delete children before parents (Restrict FK)
      await prisma.administrativeArea.deleteMany({
        where: { sourceId: geoSource.id, areaType: 'commune' },
      });
      await prisma.administrativeArea.deleteMany({
        where: { sourceId: geoSource.id, areaType: 'district' },
      });
      await prisma.administrativeArea.deleteMany({
        where: { sourceId: geoSource.id, areaType: 'province' },
      });
      await prisma.geographySource.delete({ where: { id: geoSource.id } });
    }
    if (createdUserIds.length > 0) {
      await prisma.auditLog.deleteMany({ where: { actorId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
  });

  it('enforces server-side RBAC on admin endpoints', async () => {
    const unauth = await request(app).get('/api/v1/admin/places');
    expect(unauth.status).toBe(401);

    const travelerList = await request(app)
      .get('/api/v1/admin/places')
      .set('Cookie', travelerAuth.cookie);
    expect(travelerList.status).toBe(403);

    const modImport = await request(app)
      .post('/api/v1/admin/geography/import')
      .set('Cookie', moderatorAuth.cookie)
      .set('x-csrf-token', moderatorAuth.csrfToken)
      .send({});
    expect(modImport.status).toBe(403);
  });

  it('imports geography idempotently, enforces provenance, and respects scoped filtering & fallback', async () => {
    const importPayload = {
      dryRun: true,
      source: {
        versionLabel,
        publisher: 'Automated Test Fixture',
        title: 'Synthetic Test Hierarchy',
      },
      areas: [
        {
          officialCode: `T${runId}01`,
          nameEn: 'Fixture Province',
          nameKm: 'ខេត្តសាកល្បង',
          areaType: 'province',
          parentCode: null,
        },
        {
          officialCode: `T${runId}0101`,
          nameEn: 'Fixture District',
          nameKm: 'ស្រុកសាកល្បង',
          areaType: 'district',
          parentCode: `T${runId}01`,
        },
      ],
    };

    // Dry run does not write
    const dryRes = await request(app)
      .post('/api/v1/admin/geography/import')
      .set('Cookie', adminAuth.cookie)
      .set('x-csrf-token', adminAuth.csrfToken)
      .send(importPayload);
    expect(dryRes.status).toBe(200);
    expect(dryRes.body.data.dryRun).toBe(true);
    expect(dryRes.body.data.createdCount).toBe(2);

    // Real import
    const realRes = await request(app)
      .post('/api/v1/admin/geography/import')
      .set('Cookie', adminAuth.cookie)
      .set('x-csrf-token', adminAuth.csrfToken)
      .send({ ...importPayload, dryRun: false });
    expect(realRes.status).toBe(201);
    expect(realRes.body.data.createdCount).toBe(2);

    // Repeatable import updates instead of duplicating
    const repeatRes = await request(app)
      .post('/api/v1/admin/geography/import')
      .set('Cookie', adminAuth.cookie)
      .set('x-csrf-token', adminAuth.csrfToken)
      .send({ ...importPayload, dryRun: false });
    expect(repeatRes.status).toBe(201);
    expect(repeatRes.body.data.createdCount).toBe(0);
    expect(repeatRes.body.data.updatedCount).toBe(2);

    // Public geography listing preserves official code string
    const areasRes = await request(app).get(`/api/v1/areas?q=T${runId}01`);
    expect(areasRes.status).toBe(200);
    const province = areasRes.body.data.find(
      (a: { officialCode: string }) => a.officialCode === `T${runId}01`,
    );
    const district = areasRes.body.data.find(
      (a: { officialCode: string }) => a.officialCode === `T${runId}0101`,
    );
    expect(province).toBeTruthy();
    expect(district).toBeTruthy();

    const childrenRes = await request(app).get(`/api/v1/areas/${province.id}/children`);
    expect(childrenRes.status).toBe(200);
    expect(childrenRes.body.data.map((a: { id: string }) => a.id)).toContain(district.id);

    // Admin creates category
    const catRes = await request(app)
      .post('/api/v1/admin/categories')
      .set('Cookie', adminAuth.cookie)
      .set('x-csrf-token', adminAuth.csrfToken)
      .send({
        slug: `cat-${runId}`,
        nameEn: 'Test Category',
        nameKm: 'ប្រភេទសាកល្បង',
      });
    expect(catRes.status).toBe(201);
    createdCategoryIds.push(catRes.body.data.id as string);

    // Cannot create place directly as verified
    const directVerified = await request(app)
      .post('/api/v1/admin/places')
      .set('Cookie', moderatorAuth.cookie)
      .set('x-csrf-token', moderatorAuth.csrfToken)
      .send({
        slug: `place-${runId}`,
        areaId: district.id,
        status: 'verified',
        translations: [{ locale: 'en', name: 'Fixture Place' }],
      });
    expect(directVerified.status).toBe(422);

    // Create draft place in district (English only, to verify explicit fallback)
    const createRes = await request(app)
      .post('/api/v1/admin/places')
      .set('Cookie', moderatorAuth.cookie)
      .set('x-csrf-token', moderatorAuth.csrfToken)
      .send({
        slug: `place-${runId}`,
        areaId: district.id,
        latitude: 13.4125,
        longitude: 103.867,
        status: 'draft',
        translations: [
          { locale: 'en', name: `Fixture Place ${runId}`, shortDescription: 'Summary' },
        ],
        categoryIds: [catRes.body.data.id],
        costs: [{ costType: 'ticket', amount: 5, currency: 'USD', isEstimate: true }],
      });
    expect(createRes.status).toBe(201);
    const placeId = createRes.body.data.id as string;
    createdPlaceIds.push(placeId);

    // Draft place is NOT public
    const hiddenDetail = await request(app).get(`/api/v1/places/${placeId}`);
    expect(hiddenDetail.status).toBe(404);
    const hiddenList = await request(app).get(`/api/v1/places?q=${runId}`);
    expect(hiddenList.body.data).toEqual([]);

    // Cannot promote to verified without a source-linked verification record
    const prematureVerify = await request(app)
      .patch(`/api/v1/admin/places/${placeId}`)
      .set('Cookie', moderatorAuth.cookie)
      .set('x-csrf-token', moderatorAuth.csrfToken)
      .send({ status: 'verified' });
    expect(prematureVerify.status).toBe(422);

    // Attach source + verification record
    const sourceRes = await request(app)
      .post('/api/v1/admin/sources')
      .set('Cookie', moderatorAuth.cookie)
      .set('x-csrf-token', moderatorAuth.csrfToken)
      .send({
        publisher: 'Fixture Authority',
        title: 'Fixture Reference',
        sourceUrl: 'https://data.mef.gov.kh',
        sourceType: 'official',
        accessedAt: new Date().toISOString(),
      });
    expect(sourceRes.status).toBe(201);
    createdSourceIds.push(sourceRes.body.data.id as string);

    const verRes = await request(app)
      .post('/api/v1/admin/verifications')
      .set('Cookie', moderatorAuth.cookie)
      .set('x-csrf-token', moderatorAuth.csrfToken)
      .send({
        entityType: 'place',
        entityId: placeId,
        sourceId: sourceRes.body.data.id,
        status: 'verified',
      });
    expect(verRes.status).toBe(201);

    // Now publish as verified
    const publishRes = await request(app)
      .patch(`/api/v1/admin/places/${placeId}`)
      .set('Cookie', moderatorAuth.cookie)
      .set('x-csrf-token', moderatorAuth.csrfToken)
      .send({ status: 'verified' });
    expect(publishRes.status).toBe(200);
    expect(publishRes.body.data.verificationStatus).toBe('verified');

    // Scoped filter: province query WITHOUT includeDescendants excludes child district place
    const strictScope = await request(app).get(`/api/v1/places?areaId=${province.id}`);
    expect(strictScope.status).toBe(200);
    expect(strictScope.body.data).toEqual([]);

    // Explicit includeDescendants=true includes child district place
    const expandedScope = await request(app).get(
      `/api/v1/places?areaId=${province.id}&includeDescendants=true&locale=km`,
    );
    expect(expandedScope.status).toBe(200);
    expect(expandedScope.body.data).toHaveLength(1);
    expect(expandedScope.body.data[0].isTranslationFallback).toBe(true);
    expect(expandedScope.body.data[0].resolvedLocale).toBe('en');

    // Detail endpoint by slug returns breadcrumbs, exact DECIMAL string cost, and verification
    const detailRes = await request(app).get(`/api/v1/places/place-${runId}?locale=km`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.areaBreadcrumbs.map((b: { id: string }) => b.id)).toEqual([
      province.id,
      district.id,
    ]);
    expect(detailRes.body.data.costs[0]).toMatchObject({
      costType: 'ticket',
      amount: '5.00',
      currency: 'USD',
      isEstimate: true,
    });
    expect(detailRes.body.data.verificationStatus).toBe('verified');

    // Search suggestions include both area and place
    const suggestRes = await request(app).get(`/api/v1/search/suggestions?q=${runId}`);
    expect(suggestRes.status).toBe(200);
    expect(suggestRes.body.data.some((s: { type: string }) => s.type === 'place')).toBe(true);

    // Bounding-box viewport filter includes matching coords and excludes non-matching bbox
    const insideBbox = await request(app).get(
      `/api/v1/places?q=${runId}&bbox=103.5,13.0,104.2,13.8`,
    );
    expect(insideBbox.status).toBe(200);
    expect(insideBbox.body.data).toHaveLength(1);

    const outsideBbox = await request(app).get(
      `/api/v1/places?q=${runId}&bbox=104.5,11.0,105.5,12.0`,
    );
    expect(outsideBbox.status).toBe(200);
    expect(outsideBbox.body.data).toEqual([]);
  });
});
