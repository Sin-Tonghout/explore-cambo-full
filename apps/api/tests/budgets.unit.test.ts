import { describe, expect, it } from 'vitest';
import type { ExchangeRateDto, TripExpenseDto } from '@explore-cambo/contracts';
import { calculateTripBudget } from '../src/modules/budgets/budget.calculator.js';

function makeExpense(overrides: Partial<TripExpenseDto>): TripExpenseDto {
  return {
    id: overrides.id ?? 'e1',
    tripId: 't1',
    dayId: overrides.dayId ?? 'd1',
    activityId: null,
    category: overrides.category ?? 'food',
    description: overrides.description ?? 'Meal',
    amount: overrides.amount ?? '10.00',
    currency: overrides.currency ?? 'USD',
    payerUserId: 'u1',
    splitType: overrides.splitType ?? 'shared',
    status: overrides.status ?? 'estimated',
    createdAt: '2026-12-27T00:00:00.000Z',
    updatedAt: '2026-12-27T00:00:00.000Z',
  };
}

describe('calculateTripBudget', () => {
  it('keeps USD and KHR distinct and separates estimated vs actual and shared vs per-person', () => {
    const expenses: TripExpenseDto[] = [
      // Shared hotel: $100 across 2 travelers = $50/person (actual)
      makeExpense({
        id: 'e1',
        dayId: 'd1',
        category: 'accommodation',
        amount: '100.00',
        currency: 'USD',
        splitType: 'shared',
        status: 'actual',
      }),
      // Per-person ticket: $37 x 2 travelers = $74 total, $37/person (estimated)
      makeExpense({
        id: 'e2',
        dayId: 'd1',
        category: 'tickets',
        amount: '37.00',
        currency: 'USD',
        splitType: 'per_person',
        status: 'estimated',
      }),
      // Shared tuk-tuk in KHR: 40,000 KHR across 2 travelers = 20,000/person (estimated)
      makeExpense({
        id: 'e3',
        dayId: 'd2',
        category: 'transport',
        amount: '40000.00',
        currency: 'KHR',
        splitType: 'shared',
        status: 'estimated',
      }),
    ];

    const summary = calculateTripBudget({
      tripId: 't1',
      travelerCount: 2,
      expenses,
      dayNumberById: new Map([
        ['d1', 1],
        ['d2', 2],
      ]),
      exchangeRate: null,
    });

    expect(summary.convertedTotals).toBeNull();
    expect(summary.totalsByCurrency).toEqual([
      {
        currency: 'USD',
        estimatedTotal: '74.00',
        actualTotal: '100.00',
        combinedTotal: '174.00',
        perPersonTotal: '87.00',
      },
      {
        currency: 'KHR',
        estimatedTotal: '40000.00',
        actualTotal: '0.00',
        combinedTotal: '40000.00',
        perPersonTotal: '20000.00',
      },
    ]);
    expect(summary.dailyTotals.map((d) => d.dayNumber)).toEqual([1, 2]);
    expect(summary.categoryTotals.map((c) => c.category)).toEqual([
      'accommodation',
      'tickets',
      'transport',
    ]);
  });

  it('converts totals ONLY when an explicit exchange-rate record is provided', () => {
    const rate: ExchangeRateDto = {
      id: 'r1',
      baseCurrency: 'USD',
      quoteCurrency: 'KHR',
      rate: '4000.000000',
      source: 'Configured planning fixture',
      effectiveDate: '2026-12-27',
      retrievedAt: '2026-12-27T00:00:00.000Z',
    };

    const summary = calculateTripBudget({
      tripId: 't1',
      travelerCount: 2,
      expenses: [
        makeExpense({ id: 'e1', amount: '10.00', currency: 'USD', splitType: 'shared' }),
        makeExpense({ id: 'e2', amount: '20000.00', currency: 'KHR', splitType: 'shared' }),
      ],
      dayNumberById: new Map([['d1', 1]]),
      exchangeRate: rate,
    });

    // $10 + (20,000 / 4,000 = $5) = $15 total ($7.50 per person) = 60,000 KHR (30,000 per person)
    expect(summary.convertedTotals).toEqual({
      USD: { total: '15.00', perPerson: '7.50' },
      KHR: { total: '60000.00', perPerson: '30000.00' },
    });
  });

  it('handles rounding cleanly without floating-point artifacts', () => {
    const summary = calculateTripBudget({
      tripId: 't1',
      travelerCount: 3,
      expenses: [
        makeExpense({ id: 'e1', amount: '0.10', currency: 'USD', splitType: 'per_person' }),
        makeExpense({ id: 'e2', amount: '0.20', currency: 'USD', splitType: 'per_person' }),
      ],
      dayNumberById: new Map(),
      exchangeRate: null,
    });

    expect(summary.totalsByCurrency[0]?.combinedTotal).toBe('0.90');
    expect(summary.totalsByCurrency[0]?.perPersonTotal).toBe('0.30');
  });
});
