import { Router, type Request, type Response } from 'express';
import type { ApiSuccessResponse, RecommendationResponseDto } from '@explore-cambo/contracts';
import { recommendationRequestSchema } from '@explore-cambo/validation';
import type { RecommendationsService } from './recommendations.service.js';

export function createRecommendationsRouter(
  recommendationsService: RecommendationsService,
): Router {
  const router = Router();

  router.post('/', async (req: Request, res: Response) => {
    const input = recommendationRequestSchema.parse(req.body);
    const result = await recommendationsService.recommend(input);

    const payload: ApiSuccessResponse<RecommendationResponseDto> = {
      data: {
        candidates: result.candidates,
        warnings: result.warnings,
        rankingFactors: result.rankingFactors,
      },
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  return router;
}
