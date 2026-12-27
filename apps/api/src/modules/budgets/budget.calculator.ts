import type {
  Currency,
  CurrencyBreakdownDto,
  ExchangeRateDto,
  ExpenseSplitType,
  ExpenseStatus,
  TripBudgetSummaryDto,
  TripExpenseDto,
} from '@explore-cambo/contracts';

export interface BudgetExpenseInput {
  id: string;
  dayId: string | null;
  category: string;
  amount: string;
  currency: Currency;
  splitType: ExpenseSplitType;
  status: ExpenseStatus;
}

interface Accumulator {
  estimatedCents: number;
  actualCents: number;
  perPersonCents: number;
}

function toCents(amountStr: string): number {
  const num = Number(amountStr);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

function formatCents(cents: number): string {
  return (cents / 100).toFixed(2);
}

function accumulate(
  map: Map<Currency, Accumulator>,
  expense: BudgetExpenseInput,
  travelerCount: number,
): void {
  const unitCents = toCents(expense.amount);
  const totalCents = expense.splitType === 'per_person' ? unitCents * travelerCount : unitCents;
  const perPersonCents =
    expense.splitType === 'per_person' ? unitCents : Math.round(unitCents / travelerCount);

  const acc = map.get(expense.currency) ?? {
    estimatedCents: 0,
    actualCents: 0,
    perPersonCents: 0,
  };

  if (expense.status === 'actual') {
    acc.actualCents += totalCents;
  } else {
    acc.estimatedCents += totalCents;
  }
  acc.perPersonCents += perPersonCents;
  map.set(expense.currency, acc);
}

function toBreakdowns(map: Map<Currency, Accumulator>): CurrencyBreakdownDto[] {
  const ordered: Currency[] = ['USD', 'KHR'];
  const result: CurrencyBreakdownDto[] = [];

  for (const currency of ordered) {
    const acc = map.get(currency);
    if (!acc) continue;
    const combined = acc.estimatedCents + acc.actualCents;
    result.push({
      currency,
      estimatedTotal: formatCents(acc.estimatedCents),
      actualTotal: formatCents(acc.actualCents),
      combinedTotal: formatCents(combined),
      perPersonTotal: formatCents(acc.perPersonCents),
    });
  }

  return result;
}

function convertBetweenCurrencies(
  amount: number,
  from: Currency,
  to: Currency,
  rateRecord: ExchangeRateDto,
): number | null {
  if (from === to) return amount;
  const rate = Number(rateRecord.rate);
  if (!Number.isFinite(rate) || rate <= 0) return null;

  if (rateRecord.baseCurrency === from && rateRecord.quoteCurrency === to) {
    return amount * rate;
  }
  if (rateRecord.baseCurrency === to && rateRecord.quoteCurrency === from) {
    return amount / rate;
  }
  return null;
}

export function calculateTripBudget(options: {
  tripId: string;
  travelerCount: number;
  expenses: TripExpenseDto[];
  dayNumberById: Map<string, number>;
  exchangeRate: ExchangeRateDto | null;
}): TripBudgetSummaryDto {
  const safeTravelers = Math.max(1, Math.floor(options.travelerCount));
  const overall = new Map<Currency, Accumulator>();
  const byDay = new Map<string, Map<Currency, Accumulator>>();
  const byCategory = new Map<string, Map<Currency, Accumulator>>();

  for (const expense of options.expenses) {
    accumulate(overall, expense, safeTravelers);

    const dayKey = expense.dayId ?? '__unassigned__';
    const dayMap = byDay.get(dayKey) ?? new Map<Currency, Accumulator>();
    accumulate(dayMap, expense, safeTravelers);
    byDay.set(dayKey, dayMap);

    const catKey = expense.category.toLowerCase();
    const catMap = byCategory.get(catKey) ?? new Map<Currency, Accumulator>();
    accumulate(catMap, expense, safeTravelers);
    byCategory.set(catKey, catMap);
  }

  const totalsByCurrency = toBreakdowns(overall);

  const dailyTotals = Array.from(byDay.entries())
    .map(([key, map]) => {
      const dayId = key === '__unassigned__' ? null : key;
      return {
        dayId,
        dayNumber: dayId ? (options.dayNumberById.get(dayId) ?? null) : null,
        totalsByCurrency: toBreakdowns(map),
      };
    })
    .sort((a, b) => {
      if (a.dayNumber === null && b.dayNumber === null) return 0;
      if (a.dayNumber === null) return 1;
      if (b.dayNumber === null) return -1;
      return a.dayNumber - b.dayNumber;
    });

  const categoryTotals = Array.from(byCategory.entries())
    .map(([category, map]) => ({
      category,
      totalsByCurrency: toBreakdowns(map),
    }))
    .sort((a, b) => a.category.localeCompare(b.category));

  let convertedTotals: TripBudgetSummaryDto['convertedTotals'] = null;
  if (options.exchangeRate) {
    let totalUsd = 0;
    let totalKhr = 0;
    let valid = true;

    for (const breakdown of totalsByCurrency) {
      const combined = Number(breakdown.combinedTotal);
      const asUsd = convertBetweenCurrencies(
        combined,
        breakdown.currency,
        'USD',
        options.exchangeRate,
      );
      const asKhr = convertBetweenCurrencies(
        combined,
        breakdown.currency,
        'KHR',
        options.exchangeRate,
      );
      if (asUsd === null || asKhr === null) {
        valid = false;
        break;
      }
      totalUsd += asUsd;
      totalKhr += asKhr;
    }

    if (valid) {
      const roundedUsdCents = Math.round(totalUsd * 100);
      const roundedKhr = Math.round(totalKhr);
      convertedTotals = {
        USD: {
          total: formatCents(roundedUsdCents),
          perPerson: formatCents(Math.round(roundedUsdCents / safeTravelers)),
        },
        KHR: {
          total: roundedKhr.toFixed(2),
          perPerson: Math.round(roundedKhr / safeTravelers).toFixed(2),
        },
      };
    }
  }

  return {
    tripId: options.tripId,
    travelerCount: safeTravelers,
    expenses: options.expenses,
    totalsByCurrency,
    dailyTotals,
    categoryTotals,
    exchangeRate: options.exchangeRate,
    convertedTotals,
  };
}
