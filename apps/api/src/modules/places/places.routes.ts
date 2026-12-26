import { Router, type Request, type Response } from 'express';
import type {
  ApiSuccessResponse,
  CategoryDto,
  InterestDto,
  PaginationMeta,
  PlaceDetailDto,
  PlaceSummaryDto,
  SearchSuggestionDto,
} from '@explore-cambo/contracts';
import {
  listPlacesQuerySchema,
  placeDetailQuerySchema,
  searchSuggestionsQuerySchema,
} from '@explore-cambo/validation';
import type { PlacesService } from './places.service.js';

export function createPlacesRouter(placesService: PlacesService): Router {
  const router = Router();

  router.get('/', async (req: Request, res: Response) => {
    const query = listPlacesQuerySchema.parse(req.query);
    const { items, total } = await placesService.listPublicPlaces(query);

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

  router.get('/:placeId', async (req: Request, res: Response) => {
    const query = placeDetailQuerySchema.parse(req.query);
    const placeId = String(req.params.placeId ?? '');
    const place = await placesService.getPublicPlace(placeId, query.locale);

    const payload: ApiSuccessResponse<PlaceDetailDto> = {
      data: place,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  router.get('/:placeId/related', async (req: Request, res: Response) => {
    const query = placeDetailQuerySchema.parse(req.query);
    const placeId = String(req.params.placeId ?? '');
    const related = await placesService.listRelatedPlaces(placeId, query.locale);

    const payload: ApiSuccessResponse<PlaceSummaryDto[]> = {
      data: related,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  return router;
}

export function createSearchRouter(placesService: PlacesService): Router {
  const router = Router();

  router.get('/suggestions', async (req: Request, res: Response) => {
    const query = searchSuggestionsQuerySchema.parse(req.query);
    const suggestions = await placesService.searchSuggestions(query.q, query.locale);

    const payload: ApiSuccessResponse<SearchSuggestionDto[]> = {
      data: suggestions,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  return router;
}

export function createCategoriesRouter(placesService: PlacesService): Router {
  const router = Router();

  router.get('/', async (req: Request, res: Response) => {
    const categories = await placesService.listCategories();
    const payload: ApiSuccessResponse<CategoryDto[]> = {
      data: categories,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  return router;
}

export function createInterestsRouter(placesService: PlacesService): Router {
  const router = Router();

  router.get('/', async (req: Request, res: Response) => {
    const interests = await placesService.listInterests();
    const payload: ApiSuccessResponse<InterestDto[]> = {
      data: interests,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  return router;
}
