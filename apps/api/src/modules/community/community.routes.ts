import { Router, type Request, type Response } from 'express';
import type {
  ApiSuccessResponse,
  FavoritePlaceDto,
  PaginationMeta,
  PlaceSubmissionDto,
  ReportDto,
  ReviewDto,
  StoryDetailDto,
  StorySummaryDto,
} from '@explore-cambo/contracts';
import {
  createPlaceSubmissionRequestSchema,
  createReportRequestSchema,
  createReviewRequestSchema,
  createStoryRequestSchema,
  listStoriesQuerySchema,
  placeDetailQuerySchema,
} from '@explore-cambo/validation';
import { createRequireAuth } from '../../middleware/auth.js';
import { createCsrfProtection } from '../../middleware/csrf.js';
import { createCommunityRateLimiter } from '../../middleware/rate-limit.js';
import type { DbClient } from '../../shared/prisma.js';
import type { CommunityService } from './community.service.js';

export interface CommunityRouterDeps {
  prisma: DbClient;
  csrfSecret: string;
  communityService: CommunityService;
}

export function createPlaceCommunityRouter(deps: CommunityRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.prisma);
  const csrfProtection = createCsrfProtection(deps.csrfSecret);
  const limiter = createCommunityRateLimiter();

  router.post(
    '/:placeId/favorite',
    requireAuth,
    csrfProtection,
    async (req: Request, res: Response) => {
      const placeId = String(req.params.placeId ?? '');
      const result = await deps.communityService.addFavorite(req.auth!.userId, placeId);
      const payload: ApiSuccessResponse<{ placeId: string; saved: true }> = {
        data: result,
        meta: { requestId: req.requestId },
      };
      res.status(200).json(payload);
    },
  );

  router.delete(
    '/:placeId/favorite',
    requireAuth,
    csrfProtection,
    async (req: Request, res: Response) => {
      const placeId = String(req.params.placeId ?? '');
      await deps.communityService.removeFavorite(req.auth!.userId, placeId);
      res.status(204).end();
    },
  );

  router.get('/:placeId/reviews', async (req: Request, res: Response) => {
    const placeId = String(req.params.placeId ?? '');
    const reviews = await deps.communityService.listApprovedReviews(placeId);
    const payload: ApiSuccessResponse<ReviewDto[]> = {
      data: reviews,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  router.post(
    '/:placeId/reviews',
    requireAuth,
    limiter,
    csrfProtection,
    async (req: Request, res: Response) => {
      const placeId = String(req.params.placeId ?? '');
      const input = createReviewRequestSchema.parse(req.body);
      const created = await deps.communityService.createReview(req.auth!.userId, placeId, input);
      const payload: ApiSuccessResponse<ReviewDto> = {
        data: created,
        meta: { requestId: req.requestId },
      };
      res.status(201).json(payload);
    },
  );

  return router;
}

export function createUserCommunityRouter(deps: CommunityRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.prisma);

  router.get('/me/favorites', requireAuth, async (req: Request, res: Response) => {
    const query = placeDetailQuerySchema.parse(req.query);
    const favorites = await deps.communityService.listFavorites(req.auth!.userId, query.locale);
    const payload: ApiSuccessResponse<FavoritePlaceDto[]> = {
      data: favorites,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  router.get('/me/reviews', requireAuth, async (req: Request, res: Response) => {
    const reviews = await deps.communityService.listUserReviews(req.auth!.userId);
    const payload: ApiSuccessResponse<ReviewDto[]> = {
      data: reviews,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  router.get('/me/stories', requireAuth, async (req: Request, res: Response) => {
    const stories = await deps.communityService.listUserStories(req.auth!.userId);
    const payload: ApiSuccessResponse<StorySummaryDto[]> = {
      data: stories,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  router.get('/me/submissions', requireAuth, async (req: Request, res: Response) => {
    const submissions = await deps.communityService.listUserSubmissions(req.auth!.userId);
    const payload: ApiSuccessResponse<PlaceSubmissionDto[]> = {
      data: submissions,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  return router;
}

export function createStoriesRouter(deps: CommunityRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.prisma);
  const csrfProtection = createCsrfProtection(deps.csrfSecret);
  const limiter = createCommunityRateLimiter();

  router.get('/', async (req: Request, res: Response) => {
    const query = listStoriesQuerySchema.parse(req.query);
    const { items, total } = await deps.communityService.listApprovedStories(query);
    const payload: ApiSuccessResponse<StorySummaryDto[], PaginationMeta> = {
      data: items,
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        hasMore: query.page * query.pageSize < total,
        requestId: req.requestId,
      },
    };
    res.status(200).json(payload);
  });

  router.get('/:slugOrId', async (req: Request, res: Response) => {
    const slugOrId = String(req.params.slugOrId ?? '');
    const story = await deps.communityService.getApprovedStory(slugOrId);
    const payload: ApiSuccessResponse<StoryDetailDto> = {
      data: story,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  router.post('/', requireAuth, limiter, csrfProtection, async (req: Request, res: Response) => {
    const input = createStoryRequestSchema.parse(req.body);
    const created = await deps.communityService.createStory(req.auth!.userId, input);
    const payload: ApiSuccessResponse<StoryDetailDto> = {
      data: created,
      meta: { requestId: req.requestId },
    };
    res.status(201).json(payload);
  });

  return router;
}

export function createSubmissionsRouter(deps: CommunityRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.prisma);
  const csrfProtection = createCsrfProtection(deps.csrfSecret);
  const limiter = createCommunityRateLimiter();

  router.post('/', requireAuth, limiter, csrfProtection, async (req: Request, res: Response) => {
    const input = createPlaceSubmissionRequestSchema.parse(req.body);
    const created = await deps.communityService.createSubmission(req.auth!.userId, input);
    const payload: ApiSuccessResponse<PlaceSubmissionDto> = {
      data: created,
      meta: { requestId: req.requestId },
    };
    res.status(201).json(payload);
  });

  return router;
}

export function createReportsRouter(deps: CommunityRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.prisma);
  const csrfProtection = createCsrfProtection(deps.csrfSecret);
  const limiter = createCommunityRateLimiter();

  router.post('/', requireAuth, limiter, csrfProtection, async (req: Request, res: Response) => {
    const input = createReportRequestSchema.parse(req.body);
    const created = await deps.communityService.createReport(req.auth!.userId, input);
    const payload: ApiSuccessResponse<ReportDto> = {
      data: created,
      meta: { requestId: req.requestId },
    };
    res.status(201).json(payload);
  });

  return router;
}
