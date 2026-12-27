import { Router, type Request, type Response } from 'express';
import type {
  AdminOverviewDto,
  AdminUserDto,
  ApiSuccessResponse,
  AuditLogDto,
  CategoryDto,
  ExchangeRateDto,
  GeographyImportSummaryDto,
  InterestDto,
  MediaAssetDto,
  ModerationLogDto,
  PaginationMeta,
  PlaceDetailDto,
  PlaceSubmissionDto,
  PlaceSummaryDto,
  ReportDto,
  ReviewDto,
  SourceDto,
  StoryDetailDto,
  VerificationRecordDto,
} from '@explore-cambo/contracts';
import {
  adminListLogsQuerySchema,
  adminListMediaQuerySchema,
  adminListPlacesQuerySchema,
  adminListUsersQuerySchema,
  assignUserRoleRequestSchema,
  createCategoryRequestSchema,
  createExchangeRateRequestSchema,
  createInterestRequestSchema,
  createPlaceRequestSchema,
  createSourceRequestSchema,
  createVerificationRequestSchema,
  geographyImportRequestSchema,
  moderationDecisionRequestSchema,
  moderationQueueQuerySchema,
  placeDetailQuerySchema,
  reportDecisionRequestSchema,
  reportQueueQuerySchema,
  updateMediaRightsRequestSchema,
  updatePlaceRequestSchema,
  userRoleSchema,
  uuidSchema,
} from '@explore-cambo/validation';
import { createRequireAuth, requireRole } from '../../middleware/auth.js';
import { createCsrfProtection } from '../../middleware/csrf.js';
import type { DbClient } from '../../shared/prisma.js';
import type { BudgetsService } from '../budgets/budgets.service.js';
import type { CommunityService } from '../community/community.service.js';
import type { GeographyImporter } from '../geography/geography.importer.js';
import type { PlacesService } from '../places/places.service.js';
import type { AdminService } from './admin.service.js';

export interface AdminRouterOptions {
  prisma: DbClient;
  csrfSecret: string;
  geographyImporter: GeographyImporter;
  placesService: PlacesService;
  adminService: AdminService;
  budgetsService: BudgetsService;
  communityService: CommunityService;
}

export function createAdminRouter(options: AdminRouterOptions): Router {
  const router = Router();
  const requireAuth = createRequireAuth(options.prisma);
  const csrfProtection = createCsrfProtection(options.csrfSecret);

  // Every admin route requires authentication and at least moderator or admin role.
  router.use(requireAuth, requireRole('moderator', 'admin'));

  // Dashboard overview (moderator + admin)
  router.get('/overview', async (req: Request, res: Response) => {
    const overview = await options.adminService.getOverview();
    const payload: ApiSuccessResponse<AdminOverviewDto> = {
      data: overview,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  // Geography import (admin only)
  router.post(
    '/geography/import',
    requireRole('admin'),
    csrfProtection,
    async (req: Request, res: Response) => {
      const input = geographyImportRequestSchema.parse(req.body);
      const summary = await options.geographyImporter.importDataset(input, {
        actorId: req.auth!.userId,
        requestId: req.requestId,
      });

      const payload: ApiSuccessResponse<GeographyImportSummaryDto> = {
        data: summary,
        meta: { requestId: req.requestId },
      };
      res.status(input.dryRun ? 200 : 201).json(payload);
    },
  );

  // Places management (moderator + admin)
  router.get('/places', async (req: Request, res: Response) => {
    const query = adminListPlacesQuerySchema.parse(req.query);
    const { items, total } = await options.placesService.adminListPlaces(query);

    const payload: ApiSuccessResponse<PlaceSummaryDto[], PaginationMeta> = {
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

  router.get('/places/:placeId', async (req: Request, res: Response) => {
    const placeId = uuidSchema.parse(req.params.placeId);
    const query = placeDetailQuerySchema.parse(req.query);
    const place = await options.placesService.adminGetPlaceById(placeId, query.locale);

    const payload: ApiSuccessResponse<PlaceDetailDto> = {
      data: place,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  router.post('/places', csrfProtection, async (req: Request, res: Response) => {
    const input = createPlaceRequestSchema.parse(req.body);
    const created = await options.placesService.createPlace(input, {
      actorId: req.auth!.userId,
      requestId: req.requestId,
    });

    const payload: ApiSuccessResponse<PlaceDetailDto> = {
      data: created,
      meta: { requestId: req.requestId },
    };
    res.status(201).json(payload);
  });

  router.patch('/places/:placeId', csrfProtection, async (req: Request, res: Response) => {
    const placeId = uuidSchema.parse(req.params.placeId);
    const input = updatePlaceRequestSchema.parse(req.body);
    const updated = await options.placesService.updatePlace(placeId, input, {
      actorId: req.auth!.userId,
      requestId: req.requestId,
    });

    const payload: ApiSuccessResponse<PlaceDetailDto> = {
      data: updated,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  // Categories & Interests (admin only)
  router.post(
    '/categories',
    requireRole('admin'),
    csrfProtection,
    async (req: Request, res: Response) => {
      const input = createCategoryRequestSchema.parse(req.body);
      const created = await options.adminService.createCategory(input, {
        actorId: req.auth!.userId,
        requestId: req.requestId,
      });

      const payload: ApiSuccessResponse<CategoryDto> = {
        data: created,
        meta: { requestId: req.requestId },
      };
      res.status(201).json(payload);
    },
  );

  router.post(
    '/interests',
    requireRole('admin'),
    csrfProtection,
    async (req: Request, res: Response) => {
      const input = createInterestRequestSchema.parse(req.body);
      const created = await options.adminService.createInterest(input, {
        actorId: req.auth!.userId,
        requestId: req.requestId,
      });

      const payload: ApiSuccessResponse<InterestDto> = {
        data: created,
        meta: { requestId: req.requestId },
      };
      res.status(201).json(payload);
    },
  );

  // Provenance: Sources & Verification records (moderator + admin)
  router.get('/sources', async (req: Request, res: Response) => {
    const sources = await options.adminService.listSources();
    const payload: ApiSuccessResponse<SourceDto[]> = {
      data: sources,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  router.post('/sources', csrfProtection, async (req: Request, res: Response) => {
    const input = createSourceRequestSchema.parse(req.body);
    const created = await options.adminService.createSource(input, {
      actorId: req.auth!.userId,
      requestId: req.requestId,
    });

    const payload: ApiSuccessResponse<SourceDto> = {
      data: created,
      meta: { requestId: req.requestId },
    };
    res.status(201).json(payload);
  });

  router.post('/verifications', csrfProtection, async (req: Request, res: Response) => {
    const input = createVerificationRequestSchema.parse(req.body);
    const created = await options.adminService.createVerification(input, {
      actorId: req.auth!.userId,
      requestId: req.requestId,
    });

    const payload: ApiSuccessResponse<VerificationRecordDto> = {
      data: created,
      meta: { requestId: req.requestId },
    };
    res.status(201).json(payload);
  });

  // Exchange rates management (admin only)
  router.post(
    '/exchange-rates',
    requireRole('admin'),
    csrfProtection,
    async (req: Request, res: Response) => {
      const input = createExchangeRateRequestSchema.parse(req.body);
      const created = await options.budgetsService.createExchangeRate(input, {
        actorId: req.auth!.userId,
        requestId: req.requestId,
      });

      const payload: ApiSuccessResponse<ExchangeRateDto> = {
        data: created,
        meta: { requestId: req.requestId },
      };
      res.status(201).json(payload);
    },
  );

  // Moderation queues (moderator + admin)
  router.get('/moderation/reviews', async (req: Request, res: Response) => {
    const query = moderationQueueQuerySchema.parse(req.query);
    const { items, total } = await options.communityService.listModerationReviews(query);
    const payload: ApiSuccessResponse<ReviewDto[], PaginationMeta> = {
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

  router.post(
    '/moderation/reviews/:reviewId',
    csrfProtection,
    async (req: Request, res: Response) => {
      const reviewId = uuidSchema.parse(req.params.reviewId);
      const decision = moderationDecisionRequestSchema.parse(req.body);
      const updated = await options.communityService.moderateReview(reviewId, decision, {
        moderatorId: req.auth!.userId,
        requestId: req.requestId,
      });
      const payload: ApiSuccessResponse<ReviewDto> = {
        data: updated,
        meta: { requestId: req.requestId },
      };
      res.status(200).json(payload);
    },
  );

  router.get('/moderation/stories', async (req: Request, res: Response) => {
    const query = moderationQueueQuerySchema.parse(req.query);
    const { items, total } = await options.communityService.listModerationStories(query);
    const payload: ApiSuccessResponse<StoryDetailDto[], PaginationMeta> = {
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

  router.post(
    '/moderation/stories/:storyId',
    csrfProtection,
    async (req: Request, res: Response) => {
      const storyId = uuidSchema.parse(req.params.storyId);
      const decision = moderationDecisionRequestSchema.parse(req.body);
      const updated = await options.communityService.moderateStory(storyId, decision, {
        moderatorId: req.auth!.userId,
        requestId: req.requestId,
      });
      const payload: ApiSuccessResponse<StoryDetailDto> = {
        data: updated,
        meta: { requestId: req.requestId },
      };
      res.status(200).json(payload);
    },
  );

  router.get('/moderation/submissions', async (req: Request, res: Response) => {
    const query = moderationQueueQuerySchema.parse(req.query);
    const { items, total } = await options.communityService.listModerationSubmissions(query);
    const payload: ApiSuccessResponse<PlaceSubmissionDto[], PaginationMeta> = {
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

  router.post(
    '/moderation/submissions/:submissionId',
    csrfProtection,
    async (req: Request, res: Response) => {
      const submissionId = uuidSchema.parse(req.params.submissionId);
      const decision = moderationDecisionRequestSchema.parse(req.body);
      const updated = await options.communityService.moderateSubmission(submissionId, decision, {
        moderatorId: req.auth!.userId,
        requestId: req.requestId,
      });
      const payload: ApiSuccessResponse<PlaceSubmissionDto> = {
        data: updated,
        meta: { requestId: req.requestId },
      };
      res.status(200).json(payload);
    },
  );

  router.get('/moderation/reports', async (req: Request, res: Response) => {
    const query = reportQueueQuerySchema.parse(req.query);
    const { items, total } = await options.communityService.listReports(query);
    const payload: ApiSuccessResponse<ReportDto[], PaginationMeta> = {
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

  router.post(
    '/moderation/reports/:reportId',
    csrfProtection,
    async (req: Request, res: Response) => {
      const reportId = uuidSchema.parse(req.params.reportId);
      const decision = reportDecisionRequestSchema.parse(req.body);
      const updated = await options.communityService.resolveReport(reportId, decision, {
        moderatorId: req.auth!.userId,
        requestId: req.requestId,
      });
      const payload: ApiSuccessResponse<ReportDto> = {
        data: updated,
        meta: { requestId: req.requestId },
      };
      res.status(200).json(payload);
    },
  );

  // Moderation logs (moderator + admin)
  router.get('/moderation/logs', async (req: Request, res: Response) => {
    const query = adminListLogsQuerySchema.parse(req.query);
    const { items, total } = await options.adminService.listModerationLogs(query);
    const payload: ApiSuccessResponse<ModerationLogDto[], PaginationMeta> = {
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

  // Media rights management (moderator + admin)
  router.get('/media', async (req: Request, res: Response) => {
    const query = adminListMediaQuerySchema.parse(req.query);
    const { items, total } = await options.adminService.listMedia(query);
    const payload: ApiSuccessResponse<MediaAssetDto[], PaginationMeta> = {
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

  router.patch('/media/:mediaId', csrfProtection, async (req: Request, res: Response) => {
    const mediaId = uuidSchema.parse(req.params.mediaId);
    const input = updateMediaRightsRequestSchema.parse(req.body);
    const updated = await options.adminService.updateMediaRights(mediaId, input, {
      actorId: req.auth!.userId,
      requestId: req.requestId,
    });
    const payload: ApiSuccessResponse<MediaAssetDto> = {
      data: updated,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  // User & role management (admin only)
  router.get('/users', requireRole('admin'), async (req: Request, res: Response) => {
    const query = adminListUsersQuerySchema.parse(req.query);
    const { items, total } = await options.adminService.listUsers(query);
    const payload: ApiSuccessResponse<AdminUserDto[], PaginationMeta> = {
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

  router.post(
    '/users/:userId/roles',
    requireRole('admin'),
    csrfProtection,
    async (req: Request, res: Response) => {
      const userId = uuidSchema.parse(req.params.userId);
      const input = assignUserRoleRequestSchema.parse(req.body);
      const updated = await options.adminService.assignUserRole(userId, input.role, {
        actorId: req.auth!.userId,
        requestId: req.requestId,
      });
      const payload: ApiSuccessResponse<AdminUserDto> = {
        data: updated,
        meta: { requestId: req.requestId },
      };
      res.status(200).json(payload);
    },
  );

  router.delete(
    '/users/:userId/roles/:roleCode',
    requireRole('admin'),
    csrfProtection,
    async (req: Request, res: Response) => {
      const userId = uuidSchema.parse(req.params.userId);
      const roleCode = userRoleSchema.parse(req.params.roleCode);
      const updated = await options.adminService.removeUserRole(userId, roleCode, {
        actorId: req.auth!.userId,
        requestId: req.requestId,
      });
      const payload: ApiSuccessResponse<AdminUserDto> = {
        data: updated,
        meta: { requestId: req.requestId },
      };
      res.status(200).json(payload);
    },
  );

  // Audit logs (admin only)
  router.get('/audit-logs', requireRole('admin'), async (req: Request, res: Response) => {
    const query = adminListLogsQuerySchema.parse(req.query);
    const { items, total } = await options.adminService.listAuditLogs(query);
    const payload: ApiSuccessResponse<AuditLogDto[], PaginationMeta> = {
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

  return router;
}
