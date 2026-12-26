import { describe, expect, it } from 'vitest';
import {
  resolveTranslation,
  summarizeVerification,
} from '../src/modules/places/places.presenter.js';

describe('resolveTranslation', () => {
  const translations = [
    {
      locale: 'en',
      name: 'Sample Heritage Site',
      shortDescription: 'English summary',
      description: null,
      history: null,
      accessibilityNotes: null,
    },
  ];

  it('returns exact match with isFallback false', () => {
    const result = resolveTranslation(translations, 'en');
    expect(result.resolvedLocale).toBe('en');
    expect(result.isFallback).toBe(false);
    expect(result.translation?.name).toBe('Sample Heritage Site');
  });

  it('falls back explicitly when requested locale is missing', () => {
    const result = resolveTranslation(translations, 'km');
    expect(result.resolvedLocale).toBe('en');
    expect(result.isFallback).toBe(true);
    expect(result.translation?.name).toBe('Sample Heritage Site');
  });

  it('returns null translation when no translations exist', () => {
    const result = resolveTranslation([], 'km');
    expect(result.translation).toBeNull();
    expect(result.isFallback).toBe(true);
  });
});

describe('summarizeVerification', () => {
  const now = new Date('2026-12-26T00:00:00.000Z');

  it('returns unknown when there are no verification records', () => {
    expect(summarizeVerification('draft', [], now)).toEqual({
      status: 'unknown',
      lastVerifiedAt: null,
    });
  });

  it('returns verified when checked within the freshness window', () => {
    const recent = new Date('2026-11-01T00:00:00.000Z');
    const summary = summarizeVerification(
      'verified',
      [
        {
          id: 'v1',
          entityType: 'place',
          entityId: 'p1',
          status: 'verified',
          verifiedAt: recent,
          notes: null,
          source: null,
        },
      ],
      now,
    );
    expect(summary).toEqual({
      status: 'verified',
      lastVerifiedAt: recent.toISOString(),
    });
  });

  it('marks verified record as stale when beyond the freshness window', () => {
    const old = new Date('2025-01-01T00:00:00.000Z');
    const summary = summarizeVerification(
      'verified',
      [
        {
          id: 'v1',
          entityType: 'place',
          entityId: 'p1',
          status: 'verified',
          verifiedAt: old,
          notes: null,
          source: null,
        },
      ],
      now,
    );
    expect(summary).toEqual({
      status: 'stale',
      lastVerifiedAt: old.toISOString(),
    });
  });
});
