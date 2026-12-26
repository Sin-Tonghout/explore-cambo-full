import { Router, type Request, type Response } from 'express';
import type {
  AdministrativeAreaDetailDto,
  AdministrativeAreaSummaryDto,
  ApiSuccessResponse,
  PaginationMeta,
} from '@explore-cambo/contracts';
import { listAreasQuerySchema, uuidSchema } from '@explore-cambo/validation';
import type { GeographyService } from './geography.service.js';

export function createProvincesRouter(geographyService: GeographyService): Router {
  const router = Router();

  router.get('/', async (req: Request, res: Response) => {
    const data = await geographyService.listProvinces();
    const payload: ApiSuccessResponse<AdministrativeAreaSummaryDto[]> = {
      data,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  return router;
}

export function createAreasRouter(geographyService: GeographyService): Router {
  const router = Router();

  router.get('/', async (req: Request, res: Response) => {
    const query = listAreasQuerySchema.parse(req.query);
    const { items, total } = await geographyService.listAreas(query);

    const payload: ApiSuccessResponse<AdministrativeAreaSummaryDto[], PaginationMeta> = {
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

  router.get('/:areaId', async (req: Request, res: Response) => {
    const areaId = uuidSchema.parse(req.params.areaId);
    const area = await geographyService.getAreaById(areaId);

    const payload: ApiSuccessResponse<AdministrativeAreaDetailDto> = {
      data: area,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  router.get('/:areaId/children', async (req: Request, res: Response) => {
    const areaId = uuidSchema.parse(req.params.areaId);
    const children = await geographyService.listAreaChildren(areaId);

    const payload: ApiSuccessResponse<AdministrativeAreaSummaryDto[]> = {
      data: children,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  return router;
}
