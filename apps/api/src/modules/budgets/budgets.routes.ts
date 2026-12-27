import { Router, type Request, type Response } from 'express';
import type {
  ApiSuccessResponse,
  ExchangeRateDto,
  TripBudgetSummaryDto,
  TripExpenseDto,
} from '@explore-cambo/contracts';
import {
  createTripExpenseRequestSchema,
  tripBudgetQuerySchema,
  updateTripExpenseRequestSchema,
  uuidSchema,
} from '@explore-cambo/validation';
import { createRequireAuth } from '../../middleware/auth.js';
import { createCsrfProtection } from '../../middleware/csrf.js';
import type { DbClient } from '../../shared/prisma.js';
import type { BudgetsService } from './budgets.service.js';

export function createExchangeRatesRouter(budgetsService: BudgetsService): Router {
  const router = Router();

  router.get('/', async (req: Request, res: Response) => {
    const rates = await budgetsService.listExchangeRates();
    const payload: ApiSuccessResponse<ExchangeRateDto[]> = {
      data: rates,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  return router;
}

export function createTripBudgetsRouter(options: {
  prisma: DbClient;
  csrfSecret: string;
  budgetsService: BudgetsService;
}): Router {
  const router = Router({ mergeParams: true });
  const requireAuth = createRequireAuth(options.prisma);
  const csrfProtection = createCsrfProtection(options.csrfSecret);

  router.use(requireAuth);

  router.get('/:tripId/budget', async (req: Request, res: Response) => {
    const tripId = uuidSchema.parse(req.params.tripId);
    const query = tripBudgetQuerySchema.parse(req.query);
    const summary = await options.budgetsService.getTripBudget(tripId, req.auth!.userId, query);
    const payload: ApiSuccessResponse<TripBudgetSummaryDto> = {
      data: summary,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  router.post('/:tripId/expenses', csrfProtection, async (req: Request, res: Response) => {
    const tripId = uuidSchema.parse(req.params.tripId);
    const input = createTripExpenseRequestSchema.parse(req.body);
    const expense = await options.budgetsService.createExpense(tripId, req.auth!.userId, input);
    const payload: ApiSuccessResponse<TripExpenseDto> = {
      data: expense,
      meta: { requestId: req.requestId },
    };
    res.status(201).json(payload);
  });

  router.patch(
    '/:tripId/expenses/:expenseId',
    csrfProtection,
    async (req: Request, res: Response) => {
      const tripId = uuidSchema.parse(req.params.tripId);
      const expenseId = uuidSchema.parse(req.params.expenseId);
      const input = updateTripExpenseRequestSchema.parse(req.body);
      const expense = await options.budgetsService.updateExpense(
        tripId,
        req.auth!.userId,
        expenseId,
        input,
      );
      const payload: ApiSuccessResponse<TripExpenseDto> = {
        data: expense,
        meta: { requestId: req.requestId },
      };
      res.status(200).json(payload);
    },
  );

  router.delete(
    '/:tripId/expenses/:expenseId',
    csrfProtection,
    async (req: Request, res: Response) => {
      const tripId = uuidSchema.parse(req.params.tripId);
      const expenseId = uuidSchema.parse(req.params.expenseId);
      await options.budgetsService.deleteExpense(tripId, req.auth!.userId, expenseId);
      res.status(204).end();
    },
  );

  return router;
}
