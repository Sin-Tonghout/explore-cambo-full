import { Router, type Request, type Response } from 'express';
import type { ApiSuccessResponse, HealthCheckResult } from '@explore-cambo/contracts';
import type { AppEnv } from '../../config/env.js';

export function createHealthRouter(env: AppEnv): Router {
  const router = Router();

  router.get('/', (req: Request, res: Response) => {
    const payload: ApiSuccessResponse<HealthCheckResult> = {
      data: {
        status: 'ok',
        service: 'explore-cambo-api',
        version: '0.1.0',
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.round(process.uptime()),
        environment: env.NODE_ENV,
        database: {
          status: env.DATABASE_URL ? 'unreachable' : 'not_configured',
        },
      },
      meta: {
        requestId: req.requestId,
      },
    };
    res.status(200).json(payload);
  });

  return router;
}
