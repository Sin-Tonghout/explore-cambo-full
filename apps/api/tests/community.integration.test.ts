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

describe.skipIf(!runIntegration)('community & moderation integration (MySQL)', () => {
  let prisma: DbClient;
  const runId = randomUUID().slice(0, 8);
  const versionLabel = `COMM_FIXTURE_${runId}`;
  const csrfSecret = 'integration-test-csrf-secret-min-32-chars';
  const password = 'Test-Only-Ephemeral-Password-2026!';

  const createdUserIds: string[] = [];
  let geoSourceId = '';
  let areaId = '';
  let sourceId = '';
  let placeId = '';
  let placeSlug = '';

  let app: ReturnType<typeof createApp>;
  let travelerAuth: { userId: string; cookie: string[]; csrfToken: string };
  let moderatorAuth: { userId: string; cookie: string[]; csrfToken: string };

  async function createAndLoginUser(label: string, roleCode: 'traveler' | 'moderator') {
    const email = `comm-${label}-${runId}@example.com`;
    const role = await prisma.role.findUniqueOrThrow({ where: { code: roleCode } });
    const user = await prisma.user.create({
      data: {
        email,
        displayName: `Comm ${label}`,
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

    const geoSource = await prisma.geographySource.create({
      data: { versionLabel, publisher: 'Comm Fixture', title: 'Synthetic Area' },
    });
    geoSourceId = geoSource.id;

    const area = await prisma.administrativeArea.create({
      data: {
        officialCode: `CM${runId}`,
        nameEn: 'Comm Province',
        nameKm: 'ខេត្តសាកល្បង',
        areaType: 'province',
        sourceId: geoSource.id,
      },
    });
    areaId = area.id;

    const source = await prisma.source.create({
      data: {
        publisher: 'Comm Source',
        title: 'Ref',
        sourceType: 'official',
        accessedAt: new Date(),
      },
    });
    sourceId = source.id;

    placeSlug = `comm-place-${runId}`;
    const place = await prisma.place.create({
      data: {
        slug: placeSlug,
        areaId: area.id,
        status: 'verified',
        translations: { create: { locale: 'en', name: 'Community Fixture Place' } },
      },
    });
    placeId = place.id;

    await prisma.verificationRecord.create({
      data: {
        entityType: 'place',
        entityId: place.id,
        sourceId: source.id,
        status: 'verified',
        verifiedAt: new Date(),
      },
    });
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.moderationLog.deleteMany({ where: { moderatorId: { in: createdUserIds } } });
      await prisma.auditLog.deleteMany({ where: { actorId: { in: createdUserIds } } });
      await prisma.report.deleteMany({ where: { reporterId: { in: createdUserIds } } });
      await prisma.placeSubmission.deleteMany({ where: { submitterId: { in: createdUserIds } } });
      await prisma.story.deleteMany({ where: { authorId: { in: createdUserIds } } });
      await prisma.review.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.favorite.deleteMany({ where: { userId: { in: createdUserIds } } });
    }
    if (placeId) {
      await prisma.verificationRecord.deleteMany({
        where: { entityType: 'place', entityId: placeId },
      });
      await prisma.place.delete({ where: { id: placeId } });
    }
    if (sourceId) await prisma.source.delete({ where: { id: sourceId } });
    if (areaId) await prisma.administrativeArea.delete({ where: { id: areaId } });
    if (geoSourceId) await prisma.geographySource.delete({ where: { id: geoSourceId } });
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
  });

  it('handles favorites lifecycle and blocks unauthenticated mutations', async () => {
    const anonFav = await request(app).post(`/api/v1/places/${placeId}/favorite`);
    expect(anonFav.status).toBe(401);

    const addFav = await request(app)
      .post(`/api/v1/places/${placeSlug}/favorite`)
      .set('Cookie', travelerAuth.cookie)
      .set('x-csrf-token', travelerAuth.csrfToken);
    expect(addFav.status).toBe(200);
    expect(addFav.body.data.saved).toBe(true);

    const listFav = await request(app)
      .get('/api/v1/users/me/favorites?locale=en')
      .set('Cookie', travelerAuth.cookie);
    expect(listFav.status).toBe(200);
    expect(listFav.body.data.some((f: { placeId: string }) => f.placeId === placeId)).toBe(true);

    const delFav = await request(app)
      .delete(`/api/v1/places/${placeId}/favorite`)
      .set('Cookie', travelerAuth.cookie)
      .set('x-csrf-token', travelerAuth.csrfToken);
    expect(delFav.status).toBe(204);

    const emptyFav = await request(app)
      .get('/api/v1/users/me/favorites')
      .set('Cookie', travelerAuth.cookie);
    expect(emptyFav.body.data).toEqual([]);
  });

  it('keeps reviews, stories, and submissions pending until moderated and enforces moderator RBAC', async () => {
    // Review starts pending (hidden publicly)
    const createReview = await request(app)
      .post(`/api/v1/places/${placeId}/reviews`)
      .set('Cookie', travelerAuth.cookie)
      .set('x-csrf-token', travelerAuth.csrfToken)
      .send({ rating: 5, body: 'Peaceful morning visit.' });
    expect(createReview.status).toBe(201);
    expect(createReview.body.data.status).toBe('pending');
    const reviewId = createReview.body.data.id as string;

    const publicReviewsBefore = await request(app).get(`/api/v1/places/${placeId}/reviews`);
    expect(publicReviewsBefore.body.data).toEqual([]);

    // Traveler cannot access moderation queue
    const travelerMod = await request(app)
      .get('/api/v1/admin/moderation/reviews')
      .set('Cookie', travelerAuth.cookie);
    expect(travelerMod.status).toBe(403);

    // Moderator approves review -> now public + moderation_logs recorded
    const approveReview = await request(app)
      .post(`/api/v1/admin/moderation/reviews/${reviewId}`)
      .set('Cookie', moderatorAuth.cookie)
      .set('x-csrf-token', moderatorAuth.csrfToken)
      .send({ status: 'approved', reason: 'Verified community guideline compliance.' });
    expect(approveReview.status).toBe(200);
    expect(approveReview.body.data.status).toBe('approved');

    const publicReviewsAfter = await request(app).get(`/api/v1/places/${placeId}/reviews`);
    expect(publicReviewsAfter.body.data).toHaveLength(1);

    const modLogs = await prisma.moderationLog.findMany({
      where: { entityType: 'review', entityId: reviewId },
    });
    expect(modLogs).toHaveLength(1);

    // Story starts pending (Khmer title verifies Unicode slug fallback)
    const createStory = await request(app)
      .post('/api/v1/stories')
      .set('Cookie', travelerAuth.cookie)
      .set('x-csrf-token', travelerAuth.csrfToken)
      .send({
        locale: 'km',
        title: 'ដំណើរកម្សាន្តពេលព្រឹក',
        summary: 'រឿងរ៉ាវសាកល្បង',
        body: 'នេះជាអត្ថបទសាកល្បងសម្រាប់ការត្រួតពិនិត្យមាតិកាមុនពេលផ្សព្វផ្សាយជាសាធារណៈ។',
      });
    expect(createStory.status).toBe(201);
    expect(createStory.body.data.status).toBe('pending');
    const storyId = createStory.body.data.id as string;
    const storySlug = createStory.body.data.slug as string;

    const hiddenStory = await request(app).get(`/api/v1/stories/${storySlug}`);
    expect(hiddenStory.status).toBe(404);

    // Author can see own pending story
    const myStories = await request(app)
      .get('/api/v1/users/me/stories')
      .set('Cookie', travelerAuth.cookie);
    expect(myStories.body.data.some((s: { id: string }) => s.id === storyId)).toBe(true);

    // Approve story -> publicly visible
    const approveStory = await request(app)
      .post(`/api/v1/admin/moderation/stories/${storyId}`)
      .set('Cookie', moderatorAuth.cookie)
      .set('x-csrf-token', moderatorAuth.csrfToken)
      .send({ status: 'approved' });
    expect(approveStory.status).toBe(200);

    const publicStory = await request(app).get(`/api/v1/stories/${storySlug}`);
    expect(publicStory.status).toBe(200);
    expect(publicStory.body.data.id).toBe(storyId);

    // Submission starts pending
    const subRes = await request(app)
      .post('/api/v1/submissions')
      .set('Cookie', travelerAuth.cookie)
      .set('x-csrf-token', travelerAuth.csrfToken)
      .send({
        placeId,
        suggestedName: 'Community Fixture Place',
        notes: 'Suggested note about entrance gate.',
      });
    expect(subRes.status).toBe(201);
    expect(subRes.body.data.status).toBe('pending');

    // Report creation & resolution
    const reportRes = await request(app)
      .post('/api/v1/reports')
      .set('Cookie', travelerAuth.cookie)
      .set('x-csrf-token', travelerAuth.csrfToken)
      .send({
        entityType: 'review',
        entityId: reviewId,
        reason: 'Needs check',
      });
    expect(reportRes.status).toBe(201);
    expect(reportRes.body.data.status).toBe('open');

    const resolveRes = await request(app)
      .post(`/api/v1/admin/moderation/reports/${reportRes.body.data.id}`)
      .set('Cookie', moderatorAuth.cookie)
      .set('x-csrf-token', moderatorAuth.csrfToken)
      .send({ status: 'resolved', reason: 'Reviewed and confirmed appropriate.' });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.status).toBe('resolved');
  });
});
