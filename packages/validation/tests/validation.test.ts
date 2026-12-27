import { describe, expect, it } from 'vitest';
import {
  assignUserRoleRequestSchema,
  bboxSchema,
  coordinatesSchema,
  createPlaceSubmissionRequestSchema,
  createReportRequestSchema,
  createReviewRequestSchema,
  createStoryRequestSchema,
  loginRequestSchema,
  moneyAmountSchema,
  officialCodeSchema,
  paginationQuerySchema,
  registerRequestSchema,
  routeEstimateRequestSchema,
  updateMediaRightsRequestSchema,
  updateProfileRequestSchema,
} from '../src/index.js';

describe('shared validation schemas', () => {
  it('preserves leading zeroes in official administrative codes', () => {
    const parsed = officialCodeSchema.parse('010203');
    expect(parsed).toBe('010203');
  });

  it('rejects empty or invalid official codes', () => {
    expect(officialCodeSchema.safeParse('   ').success).toBe(false);
    expect(officialCodeSchema.safeParse('01 02').success).toBe(false);
  });

  it('validates pagination bounds and defaults', () => {
    expect(paginationQuerySchema.parse({})).toEqual({ page: 1, pageSize: 20 });
    expect(paginationQuerySchema.safeParse({ page: 0 }).success).toBe(false);
    expect(paginationQuerySchema.safeParse({ pageSize: 500 }).success).toBe(false);
  });

  it('validates geographic coordinates', () => {
    expect(coordinatesSchema.safeParse({ latitude: 11.5564, longitude: 104.9282 }).success).toBe(
      true,
    );
    expect(coordinatesSchema.safeParse({ latitude: 95, longitude: 104.9282 }).success).toBe(false);
  });

  it('requires explicit USD or KHR currency for money amounts', () => {
    expect(moneyAmountSchema.parse({ amount: 4000, currency: 'KHR' })).toEqual({
      amount: 4000,
      currency: 'KHR',
    });
    expect(moneyAmountSchema.safeParse({ amount: 10, currency: 'EUR' }).success).toBe(false);
    expect(moneyAmountSchema.safeParse({ amount: -1, currency: 'USD' }).success).toBe(false);
  });

  it('normalizes email and username and rejects unknown fields on auth schemas', () => {
    const parsed = registerRequestSchema.parse({
      email: '  Traveler@Example.COM  ',
      password: 'a-strong-password-123',
      displayName: '  Sokha  ',
      username: '  Sokha_KH ',
    });
    expect(parsed.email).toBe('traveler@example.com');
    expect(parsed.username).toBe('sokha_kh');
    expect(parsed.displayName).toBe('Sokha');

    expect(
      registerRequestSchema.safeParse({
        email: 'a@example.com',
        password: 'a-strong-password-123',
        displayName: 'Sokha',
        role: 'admin',
      }).success,
    ).toBe(false);

    expect(
      registerRequestSchema.safeParse({
        email: 'a@example.com',
        password: 'short',
        displayName: 'Sokha',
      }).success,
    ).toBe(false);

    expect(
      loginRequestSchema.safeParse({
        email: 'a@example.com',
        password: 'any',
        extra: true,
      }).success,
    ).toBe(false);
  });

  it('requires at least one valid field on profile update', () => {
    expect(updateProfileRequestSchema.safeParse({}).success).toBe(false);
    expect(updateProfileRequestSchema.safeParse({ displayName: 'Dara' }).success).toBe(true);
    expect(updateProfileRequestSchema.safeParse({ username: null }).success).toBe(true);
  });

  it('validates map viewport bbox and routing estimate requests', () => {
    expect(bboxSchema.parse('103.5,13.0,104.2,13.8')).toEqual({
      minLng: 103.5,
      minLat: 13.0,
      maxLng: 104.2,
      maxLat: 13.8,
    });
    expect(bboxSchema.safeParse('104.2,13.0,103.5,13.8').success).toBe(false);
    expect(bboxSchema.safeParse('103.5,13.0,104.2').success).toBe(false);
    expect(bboxSchema.safeParse('200,13.0,201,13.8').success).toBe(false);

    expect(
      routeEstimateRequestSchema.safeParse({
        origin: { latitude: 11.5564, longitude: 104.9282 },
        destination: { latitude: 13.3633, longitude: 103.8564 },
        mode: 'car',
      }).success,
    ).toBe(true);
    expect(
      routeEstimateRequestSchema.safeParse({
        origin: { latitude: 11.5564, longitude: 104.9282 },
        destination: { latitude: 13.3633, longitude: 103.8564 },
        mode: 'helicopter',
      }).success,
    ).toBe(false);
  });

  it('validates community review, story, submission, and report schemas', () => {
    expect(createReviewRequestSchema.safeParse({ rating: 5, body: 'Great place' }).success).toBe(
      true,
    );
    expect(createReviewRequestSchema.safeParse({ rating: 6 }).success).toBe(false);
    expect(createReviewRequestSchema.safeParse({ rating: 4, status: 'approved' }).success).toBe(
      false,
    );

    expect(
      createStoryRequestSchema.safeParse({
        locale: 'km',
        title: 'ដំណើរកម្សាន្ត',
        body: 'អត្ថបទសាកល្បងសម្រាប់ការធ្វើដំណើរទៅកាន់ខេត្តសៀមរាប។',
      }).success,
    ).toBe(true);
    expect(
      createStoryRequestSchema.safeParse({
        locale: 'en',
        title: 'Hi',
        body: 'Too short',
      }).success,
    ).toBe(false);

    expect(
      createPlaceSubmissionRequestSchema.safeParse({
        suggestedName: 'Community Café',
        notes: 'Opening hours appear updated on the entrance sign.',
      }).success,
    ).toBe(true);

    expect(
      createReportRequestSchema.safeParse({
        entityType: 'review',
        entityId: '11111111-1111-4111-8111-111111111111',
        reason: 'Spam link',
      }).success,
    ).toBe(true);
    expect(
      createReportRequestSchema.safeParse({
        entityType: 'user',
        entityId: '11111111-1111-4111-8111-111111111111',
        reason: 'Invalid entity type',
      }).success,
    ).toBe(false);
  });

  it('validates admin role assignment and media rights update schemas', () => {
    expect(assignUserRoleRequestSchema.safeParse({ role: 'moderator' }).success).toBe(true);
    expect(assignUserRoleRequestSchema.safeParse({ role: 'superadmin' }).success).toBe(false);

    expect(updateMediaRightsRequestSchema.safeParse({}).success).toBe(false);
    expect(
      updateMediaRightsRequestSchema.safeParse({
        rightsStatus: 'cleared',
        license: 'CC BY 4.0',
        attribution: 'Credit',
      }).success,
    ).toBe(true);
  });
});
