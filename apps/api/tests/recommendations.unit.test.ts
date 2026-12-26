import { describe, expect, it } from 'vitest';
import {
  buildDaySchedules,
  type CandidatePlaceInput,
  detectActivityOverlaps,
  rankRecommendationCandidates,
} from '../src/modules/recommendations/recommendations.engine.js';

function makeCandidate(overrides: Partial<CandidatePlaceInput>): CandidatePlaceInput {
  return {
    id: overrides.id ?? 'p1',
    slug: overrides.slug ?? 'place-1',
    areaId: overrides.areaId ?? 'a1',
    areaName: overrides.areaName ?? 'Province A',
    name: overrides.name ?? 'Place 1',
    verificationStatus: overrides.verificationStatus ?? 'verified',
    lastVerifiedAt: overrides.lastVerifiedAt ?? '2026-12-01T00:00:00.000Z',
    latitude: overrides.latitude === undefined ? 13.4 : overrides.latitude,
    longitude: overrides.longitude === undefined ? 103.8 : overrides.longitude,
    interestSlugs: overrides.interestSlugs ?? ['heritage'],
    hasOpeningHours: overrides.hasOpeningHours ?? true,
    openingHours: overrides.openingHours ?? [],
    estimatedCost: overrides.estimatedCost === undefined ? '10.00' : overrides.estimatedCost,
    currency: overrides.currency === undefined ? 'USD' : overrides.currency,
    costIsEstimate: overrides.costIsEstimate ?? true,
  };
}

describe('recommendation engine (pure unit tests)', () => {
  it('ranks verified interest-matching candidates above stale/unconfirmed candidates', () => {
    const places = [
      makeCandidate({
        id: 'stale-1',
        slug: 'stale-1',
        verificationStatus: 'stale',
        interestSlugs: ['food'],
        hasOpeningHours: false,
        estimatedCost: null,
        currency: null,
      }),
      makeCandidate({
        id: 'verified-1',
        slug: 'verified-1',
        verificationStatus: 'verified',
        interestSlugs: ['heritage', 'photography'],
        hasOpeningHours: true,
        estimatedCost: '15.00',
        currency: 'USD',
      }),
    ];

    const result = rankRecommendationCandidates(places, {
      requestedAreaIds: ['a1'],
      interestSlugs: ['heritage', 'photography'],
      budget: { amount: 100, currency: 'USD', scope: 'total' },
      travelerCount: 2,
      durationDays: 2,
      pace: 'balanced',
      locale: 'en',
    });

    expect(result.candidates[0]?.placeId).toBe('verified-1');
    expect(result.candidates[0]?.score).toBeGreaterThan(result.candidates[1]!.score);
    expect(result.candidates[0]?.reasons.length).toBeGreaterThan(0);

    const staleWarnings = result.candidates[1]?.warnings.map((w) => w.code) ?? [];
    expect(staleWarnings).toContain('STALE_DATA');
    expect(staleWarnings).toContain('MISSING_HOURS');
    expect(staleWarnings).toContain('MISSING_COST');
  });

  it('warns instead of silently converting when cost and budget currencies differ', () => {
    const result = rankRecommendationCandidates(
      [makeCandidate({ estimatedCost: '40000.00', currency: 'KHR' })],
      {
        requestedAreaIds: ['a1'],
        interestSlugs: ['heritage'],
        budget: { amount: 50, currency: 'USD', scope: 'total' },
        travelerCount: 1,
        durationDays: 1,
        pace: 'balanced',
        locale: 'en',
      },
    );

    expect(result.candidates[0]?.warnings.some((w) => w.code === 'BUDGET_NOT_COMPARABLE')).toBe(
      true,
    );
  });

  it('creates exact requested day count and emits unconfirmed travel warnings when routing unavailable', () => {
    const rawPlaces = [
      makeCandidate({ id: 'p1', slug: 'p1', name: 'Stop 1' }),
      makeCandidate({ id: 'p2', slug: 'p2', name: 'Stop 2' }),
      makeCandidate({ id: 'p3', slug: 'p3', name: 'Stop 3' }),
    ];
    const ranked = rankRecommendationCandidates(rawPlaces, {
      requestedAreaIds: ['a1'],
      interestSlugs: [],
      travelerCount: 1,
      durationDays: 3,
      pace: 'relaxed',
      locale: 'en',
    });

    const schedule = buildDaySchedules({
      candidates: ranked.candidates,
      candidateMetaById: new Map(rawPlaces.map((p) => [p.id, p])),
      durationDays: 3,
      startDate: '2027-01-10',
      pace: 'relaxed',
      routingAvailable: false,
    });

    expect(schedule.days).toHaveLength(3);
    expect(schedule.days.map((d) => d.date)).toEqual(['2027-01-10', '2027-01-11', '2027-01-12']);
    expect(schedule.days[0]?.activities).toHaveLength(2);
    expect(schedule.days[1]?.activities).toHaveLength(1);
    expect(schedule.days[2]?.activities).toHaveLength(0);
    expect(schedule.warnings.some((w) => w.code === 'UNCONFIRMED_TRAVEL_TIME')).toBe(true);
    expect(schedule.warnings.some((w) => w.code === 'INSUFFICIENT_CANDIDATES')).toBe(true);
  });

  it('detects overlapping scheduled activities within a day', () => {
    const warnings = detectActivityOverlaps([
      {
        dayNumber: 1,
        activities: [
          {
            id: '1',
            titleSnapshot: 'Morning Stop',
            startAt: new Date('2027-01-10T02:00:00.000Z'),
            endAt: new Date('2027-01-10T04:00:00.000Z'),
          },
          {
            id: '2',
            titleSnapshot: 'Early Stop',
            startAt: new Date('2027-01-10T03:30:00.000Z'),
            endAt: new Date('2027-01-10T05:00:00.000Z'),
          },
        ],
      },
    ]);

    expect(warnings).toHaveLength(1);
    expect(warnings[0]?.code).toBe('SCHEDULE_OVERLAP');
  });
});
