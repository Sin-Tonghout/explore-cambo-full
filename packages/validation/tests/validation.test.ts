import { describe, expect, it } from 'vitest';
import {
  coordinatesSchema,
  moneyAmountSchema,
  officialCodeSchema,
  paginationQuerySchema,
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
});
