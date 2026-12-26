import { Router, type Request, type Response } from 'express';
import type { ApiSuccessResponse, RouteEstimateDto } from '@explore-cambo/contracts';
import { routeEstimateRequestSchema } from '@explore-cambo/validation';
import type { RoutingService } from './routing.service.js';

export function createRoutingRouter(routingService: RoutingService): Router {
  const router = Router();

  router.post('/estimate', async (req: Request, res: Response) => {
    const input = routeEstimateRequestSchema.parse(req.body);
    const estimate = await routingService.estimate(input.origin, input.destination, input.mode);

    const payload: ApiSuccessResponse<RouteEstimateDto> = {
      data: estimate,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  return router;
}
