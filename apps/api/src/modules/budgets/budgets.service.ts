import type {
  Currency,
  ExchangeRateDto,
  ExpenseSplitType,
  ExpenseStatus,
  TripBudgetSummaryDto,
  TripExpenseDto,
  TripPermission,
} from '@explore-cambo/contracts';
import type {
  CreateExchangeRateRequestInput,
  CreateTripExpenseRequestInput,
  TripBudgetQuery,
  UpdateTripExpenseRequestInput,
} from '@explore-cambo/validation';
import { Prisma } from '../../generated/prisma/client.js';
import { ApiError } from '../../shared/api-error.js';
import { recordAuditLog } from '../../shared/audit.js';
import type { DbClient } from '../../shared/prisma.js';
import { calculateTripBudget } from './budget.calculator.js';

export function serializeExchangeRate(row: {
  id: string;
  baseCurrency: string;
  quoteCurrency: string;
  rate: Prisma.Decimal;
  source: string;
  effectiveDate: Date;
  retrievedAt: Date;
}): ExchangeRateDto {
  return {
    id: row.id,
    baseCurrency: row.baseCurrency as Currency,
    quoteCurrency: row.quoteCurrency as Currency,
    rate: row.rate.toFixed(6),
    source: row.source,
    effectiveDate: row.effectiveDate.toISOString().slice(0, 10),
    retrievedAt: row.retrievedAt.toISOString(),
  };
}

function serializeExpense(row: {
  id: string;
  tripId: string;
  dayId: string | null;
  activityId: string | null;
  category: string;
  description: string;
  amount: Prisma.Decimal;
  currency: string;
  payerUserId: string | null;
  splitType: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}): TripExpenseDto {
  return {
    id: row.id,
    tripId: row.tripId,
    dayId: row.dayId,
    activityId: row.activityId,
    category: row.category,
    description: row.description,
    amount: row.amount.toFixed(2),
    currency: row.currency as Currency,
    payerUserId: row.payerUserId,
    splitType: row.splitType as ExpenseSplitType,
    status: row.status as ExpenseStatus,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export class BudgetsService {
  constructor(private readonly prisma: DbClient) {}

  private async authorizeTrip(
    tripId: string,
    userId: string,
    required: TripPermission,
  ): Promise<{ id: string; days: Array<{ id: string; dayNumber: number }> }> {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: {
        members: { where: { userId } },
        days: { select: { id: true, dayNumber: true } },
      },
    });

    if (!trip) {
      throw new ApiError(404, 'NOT_FOUND', 'Trip not found.');
    }

    const permission: TripPermission | null =
      trip.ownerId === userId
        ? 'edit'
        : ((trip.members[0]?.permission as TripPermission | undefined) ?? null);

    if (!permission) {
      throw new ApiError(404, 'NOT_FOUND', 'Trip not found.');
    }

    if (required === 'edit' && permission !== 'edit') {
      throw new ApiError(403, 'FORBIDDEN', 'You have view-only access to this trip.');
    }

    return { id: trip.id, days: trip.days };
  }

  async listExchangeRates(): Promise<ExchangeRateDto[]> {
    const rows = await this.prisma.exchangeRate.findMany({
      orderBy: [{ effectiveDate: 'desc' }, { retrievedAt: 'desc' }],
      take: 50,
    });
    return rows.map(serializeExchangeRate);
  }

  async createExchangeRate(
    input: CreateExchangeRateRequestInput,
    context: { actorId: string; requestId: string },
  ): Promise<ExchangeRateDto> {
    const created = await this.prisma.exchangeRate.create({
      data: {
        baseCurrency: input.baseCurrency,
        quoteCurrency: input.quoteCurrency,
        rate: new Prisma.Decimal(input.rate.toFixed(6)),
        source: input.source,
        effectiveDate: new Date(`${input.effectiveDate}T00:00:00.000Z`),
      },
    });

    await recordAuditLog(this.prisma, {
      actorId: context.actorId,
      action: 'exchange_rate.created',
      entityType: 'exchange_rate',
      entityId: created.id,
      requestId: context.requestId,
      metadata: {
        pair: `${input.baseCurrency}/${input.quoteCurrency}`,
        effectiveDate: input.effectiveDate,
      },
    });

    return serializeExchangeRate(created);
  }

  async getTripBudget(
    tripId: string,
    userId: string,
    query: TripBudgetQuery,
  ): Promise<TripBudgetSummaryDto> {
    const trip = await this.authorizeTrip(tripId, userId, 'view');

    const [expenseRows, rateRow] = await Promise.all([
      this.prisma.tripExpense.findMany({
        where: { tripId },
        orderBy: [{ createdAt: 'asc' }],
      }),
      query.exchangeRateId
        ? this.prisma.exchangeRate.findUnique({ where: { id: query.exchangeRateId } })
        : this.prisma.exchangeRate.findFirst({
            orderBy: [{ effectiveDate: 'desc' }, { retrievedAt: 'desc' }],
          }),
    ]);

    const dayNumberById = new Map(trip.days.map((d) => [d.id, d.dayNumber]));
    return calculateTripBudget({
      tripId: trip.id,
      travelerCount: query.travelerCount,
      expenses: expenseRows.map(serializeExpense),
      dayNumberById,
      exchangeRate: rateRow ? serializeExchangeRate(rateRow) : null,
    });
  }

  async createExpense(
    tripId: string,
    userId: string,
    input: CreateTripExpenseRequestInput,
  ): Promise<TripExpenseDto> {
    const trip = await this.authorizeTrip(tripId, userId, 'edit');

    if (input.dayId && !trip.days.some((d) => d.id === input.dayId)) {
      throw new ApiError(422, 'UNPROCESSABLE_ENTITY', 'Referenced trip day does not exist.');
    }

    if (input.activityId) {
      const activity = await this.prisma.tripActivity.findFirst({
        where: {
          id: input.activityId,
          day: { tripId },
        },
        select: { id: true },
      });
      if (!activity) {
        throw new ApiError(
          422,
          'UNPROCESSABLE_ENTITY',
          'Referenced activity does not belong to this trip.',
        );
      }
    }

    const created = await this.prisma.tripExpense.create({
      data: {
        tripId,
        dayId: input.dayId ?? null,
        activityId: input.activityId ?? null,
        category: input.category,
        description: input.description,
        amount: new Prisma.Decimal(input.amount.toFixed(2)),
        currency: input.currency,
        payerUserId: userId,
        splitType: input.splitType,
        status: input.status,
      },
    });

    return serializeExpense(created);
  }

  async updateExpense(
    tripId: string,
    userId: string,
    expenseId: string,
    input: UpdateTripExpenseRequestInput,
  ): Promise<TripExpenseDto> {
    const trip = await this.authorizeTrip(tripId, userId, 'edit');

    const existing = await this.prisma.tripExpense.findFirst({
      where: { id: expenseId, tripId },
      select: { id: true },
    });
    if (!existing) {
      throw new ApiError(404, 'NOT_FOUND', 'Trip expense not found.');
    }

    if (input.dayId && !trip.days.some((d) => d.id === input.dayId)) {
      throw new ApiError(422, 'UNPROCESSABLE_ENTITY', 'Referenced trip day does not exist.');
    }

    const updated = await this.prisma.tripExpense.update({
      where: { id: expenseId },
      data: {
        ...(input.dayId !== undefined ? { dayId: input.dayId } : {}),
        ...(input.activityId !== undefined ? { activityId: input.activityId } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.amount !== undefined
          ? { amount: new Prisma.Decimal(input.amount.toFixed(2)) }
          : {}),
        ...(input.currency !== undefined ? { currency: input.currency } : {}),
        ...(input.splitType !== undefined ? { splitType: input.splitType } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
    });

    return serializeExpense(updated);
  }

  async deleteExpense(tripId: string, userId: string, expenseId: string): Promise<void> {
    await this.authorizeTrip(tripId, userId, 'edit');
    const existing = await this.prisma.tripExpense.findFirst({
      where: { id: expenseId, tripId },
      select: { id: true },
    });
    if (!existing) {
      throw new ApiError(404, 'NOT_FOUND', 'Trip expense not found.');
    }
    await this.prisma.tripExpense.delete({ where: { id: expenseId } });
  }
}
