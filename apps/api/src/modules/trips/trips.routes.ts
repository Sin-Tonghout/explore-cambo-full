import { Router, type Request, type Response } from 'express';
import type {
  ApiSuccessResponse,
  RecommendationWarningDto,
  SharedTripViewDto,
  TripDetailDto,
  TripRecalculateResultDto,
  TripShareLinkCreatedDto,
  TripShareLinkDto,
  TripSummaryDto,
} from '@explore-cambo/contracts';
import {
  addTripDayRequestSchema,
  createShareLinkRequestSchema,
  createTripActivityRequestSchema,
  createTripRequestSchema,
  deleteTripActivityQuerySchema,
  generateTripRequestSchema,
  regenerateTripDayRequestSchema,
  reorderTripActivitiesRequestSchema,
  routeModeSchema,
  updateTripActivityRequestSchema,
  updateTripRequestSchema,
  uuidSchema,
} from '@explore-cambo/validation';
import { createRequireAuth } from '../../middleware/auth.js';
import { createCsrfProtection } from '../../middleware/csrf.js';
import type { DbClient } from '../../shared/prisma.js';
import type { TripsService } from './trips.service.js';

export interface TripsRouterOptions {
  prisma: DbClient;
  csrfSecret: string;
  tripsService: TripsService;
}

export function createTripsRouter(options: TripsRouterOptions): Router {
  const router = Router();
  const requireAuth = createRequireAuth(options.prisma);
  const csrfProtection = createCsrfProtection(options.csrfSecret);

  // Every trip endpoint requires authentication (private trips deny by default).
  router.use(requireAuth);

  router.get('/', async (req: Request, res: Response) => {
    const trips = await options.tripsService.listUserTrips(req.auth!.userId);
    const payload: ApiSuccessResponse<TripSummaryDto[]> = {
      data: trips,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  router.post('/', csrfProtection, async (req: Request, res: Response) => {
    const input = createTripRequestSchema.parse(req.body);
    const trip = await options.tripsService.createTrip(req.auth!.userId, input, req.requestId);
    const payload: ApiSuccessResponse<TripDetailDto> = {
      data: trip,
      meta: { requestId: req.requestId },
    };
    res.status(201).json(payload);
  });

  router.post('/generate', csrfProtection, async (req: Request, res: Response) => {
    const input = generateTripRequestSchema.parse(req.body);
    const result = await options.tripsService.generateTrip(req.auth!.userId, input, req.requestId);
    const payload: ApiSuccessResponse<{
      trip: TripDetailDto;
      warnings: RecommendationWarningDto[];
    }> = {
      data: result,
      meta: { requestId: req.requestId },
    };
    res.status(201).json(payload);
  });

  router.get('/:tripId', async (req: Request, res: Response) => {
    const tripId = uuidSchema.parse(req.params.tripId);
    const trip = await options.tripsService.getTripDetail(tripId, req.auth!.userId);
    const payload: ApiSuccessResponse<TripDetailDto> = {
      data: trip,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  router.patch('/:tripId', csrfProtection, async (req: Request, res: Response) => {
    const tripId = uuidSchema.parse(req.params.tripId);
    const input = updateTripRequestSchema.parse(req.body);
    const trip = await options.tripsService.updateTrip(tripId, req.auth!.userId, input);
    const payload: ApiSuccessResponse<TripDetailDto> = {
      data: trip,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  router.delete('/:tripId', csrfProtection, async (req: Request, res: Response) => {
    const tripId = uuidSchema.parse(req.params.tripId);
    await options.tripsService.deleteTrip(tripId, req.auth!.userId, req.requestId);
    res.status(204).end();
  });

  router.post('/:tripId/days', csrfProtection, async (req: Request, res: Response) => {
    const tripId = uuidSchema.parse(req.params.tripId);
    const input = addTripDayRequestSchema.parse(req.body);
    const trip = await options.tripsService.addDay(tripId, req.auth!.userId, input);
    const payload: ApiSuccessResponse<TripDetailDto> = {
      data: trip,
      meta: { requestId: req.requestId },
    };
    res.status(201).json(payload);
  });

  router.post('/:tripId/activities', csrfProtection, async (req: Request, res: Response) => {
    const tripId = uuidSchema.parse(req.params.tripId);
    const input = createTripActivityRequestSchema.parse(req.body);
    const trip = await options.tripsService.addActivity(tripId, req.auth!.userId, input);
    const payload: ApiSuccessResponse<TripDetailDto> = {
      data: trip,
      meta: { requestId: req.requestId },
    };
    res.status(201).json(payload);
  });

  router.patch(
    '/:tripId/activities/:activityId',
    csrfProtection,
    async (req: Request, res: Response) => {
      const tripId = uuidSchema.parse(req.params.tripId);
      const activityId = uuidSchema.parse(req.params.activityId);
      const input = updateTripActivityRequestSchema.parse(req.body);
      const trip = await options.tripsService.updateActivity(
        tripId,
        req.auth!.userId,
        activityId,
        input,
      );
      const payload: ApiSuccessResponse<TripDetailDto> = {
        data: trip,
        meta: { requestId: req.requestId },
      };
      res.status(200).json(payload);
    },
  );

  router.delete(
    '/:tripId/activities/:activityId',
    csrfProtection,
    async (req: Request, res: Response) => {
      const tripId = uuidSchema.parse(req.params.tripId);
      const activityId = uuidSchema.parse(req.params.activityId);
      const query = deleteTripActivityQuerySchema.parse(req.query);
      const trip = await options.tripsService.deleteActivity(
        tripId,
        req.auth!.userId,
        activityId,
        query.expectedVersion,
      );
      const payload: ApiSuccessResponse<TripDetailDto> = {
        data: trip,
        meta: { requestId: req.requestId },
      };
      res.status(200).json(payload);
    },
  );

  router.post('/:tripId/reorder', csrfProtection, async (req: Request, res: Response) => {
    const tripId = uuidSchema.parse(req.params.tripId);
    const input = reorderTripActivitiesRequestSchema.parse(req.body);
    const trip = await options.tripsService.reorderActivities(tripId, req.auth!.userId, input);
    const payload: ApiSuccessResponse<TripDetailDto> = {
      data: trip,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  router.post('/:tripId/recalculate', csrfProtection, async (req: Request, res: Response) => {
    const tripId = uuidSchema.parse(req.params.tripId);
    const mode = routeModeSchema.default('unknown').parse(req.body?.mode);
    const result = await options.tripsService.recalculateTrip(tripId, req.auth!.userId, mode);
    const payload: ApiSuccessResponse<TripRecalculateResultDto> = {
      data: result,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  router.post(
    '/:tripId/days/:dayId/regenerate',
    csrfProtection,
    async (req: Request, res: Response) => {
      const tripId = uuidSchema.parse(req.params.tripId);
      const dayId = uuidSchema.parse(req.params.dayId);
      const input = regenerateTripDayRequestSchema.parse(req.body);
      const result = await options.tripsService.regenerateDay(
        tripId,
        req.auth!.userId,
        dayId,
        input,
      );
      const payload: ApiSuccessResponse<{
        trip: TripDetailDto;
        warnings: RecommendationWarningDto[];
      }> = {
        data: result,
        meta: { requestId: req.requestId },
      };
      res.status(200).json(payload);
    },
  );

  router.post('/:tripId/duplicate', csrfProtection, async (req: Request, res: Response) => {
    const tripId = uuidSchema.parse(req.params.tripId);
    const trip = await options.tripsService.duplicateTrip(tripId, req.auth!.userId, req.requestId);
    const payload: ApiSuccessResponse<TripDetailDto> = {
      data: trip,
      meta: { requestId: req.requestId },
    };
    res.status(201).json(payload);
  });

  router.get('/:tripId/share-links', async (req: Request, res: Response) => {
    const tripId = uuidSchema.parse(req.params.tripId);
    const links = await options.tripsService.listShareLinks(tripId, req.auth!.userId);
    const payload: ApiSuccessResponse<TripShareLinkDto[]> = {
      data: links,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  router.post('/:tripId/share-links', csrfProtection, async (req: Request, res: Response) => {
    const tripId = uuidSchema.parse(req.params.tripId);
    const input = createShareLinkRequestSchema.parse(req.body ?? {});
    const created = await options.tripsService.createShareLink(
      tripId,
      req.auth!.userId,
      input,
      req.requestId,
    );
    const payload: ApiSuccessResponse<TripShareLinkCreatedDto> = {
      data: created,
      meta: { requestId: req.requestId },
    };
    res.status(201).json(payload);
  });

  router.delete(
    '/:tripId/share-links/:shareId',
    csrfProtection,
    async (req: Request, res: Response) => {
      const tripId = uuidSchema.parse(req.params.tripId);
      const shareId = uuidSchema.parse(req.params.shareId);
      await options.tripsService.revokeShareLink(tripId, req.auth!.userId, shareId, req.requestId);
      res.status(204).end();
    },
  );

  return router;
}

export function createSharedTripsRouter(tripsService: TripsService): Router {
  const router = Router();

  router.get('/:token', async (req: Request, res: Response) => {
    const token = String(req.params.token ?? '');
    const shared = await tripsService.getSharedTripByToken(token);
    const payload: ApiSuccessResponse<SharedTripViewDto> = {
      data: shared,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  return router;
}
