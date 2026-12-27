import { Router, type Request, type Response } from 'express';
import type {
  ApiSuccessResponse,
  CategoryDto,
  ExchangeRateDto,
  GeographyImportSummaryDto,
  InterestDto,
  PaginationMeta,
  PlaceDetailDto,
  PlaceSummaryDto,
  SourceDto,
  VerificationRecordDto,
} from '@explore-cambo/contracts';
import {
  adminListPlacesQuerySchema,
  createCategoryRequestSchema,
  createExchangeRateRequestSchema,
  createInterestRequestSchema,
  createPlaceRequestSchema,
  createSourceRequestSchema,
  createVerificationRequestSchema,
  geographyImportRequestSchema,
  placeDetailQuerySchema,
  updatePlaceRequestSchema,
  uuidSchema,
} from '@explore-cambo/validation';
import { createRequireAuth, requireRole } from '../../middleware/auth.js';
import { createCsrfProtection } from '../../middleware/csrf.js';
import type { DbClient } from '../../shared/prisma.js';
import type { BudgetsService } from '../budgets/budgets.service.js';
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
}

export function createAdminRouter(options: AdminRouterOptions): Router {
  const router = Router();
  const requireAuth = createRequireAuth(options.prisma);
  const csrfProtection = createCsrfProtection(options.csrfSecret);

  // Every admin route requires authentication and at least moderator or admin role.
  router.use(requireAuth, requireRole('moderator', 'admin'));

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

  return router;
}
