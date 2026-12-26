import { Router, type Request, type Response } from 'express';
import type { ApiSuccessResponse, HealthCheckResult } from '@explore-cambo/contracts';
import type { AppEnv } from '../../config/env.js';

export type DatabaseHealthCheck = () => Promise<boolean>;

export function createHealthRouter(env: AppEnv, checkDatabase?: DatabaseHealthCheck): Router {
  const router = Router();

  router.get('/', async (req: Request, res: Response) => {
    let databaseStatus: HealthCheckResult['database']['status'] = 'not_configured';

    if (checkDatabase) {
      try {
        databaseStatus = (await checkDatabase()) ? 'connected' : 'unreachable';
      } catch {
        databaseStatus = 'unreachable';
      }
    } else if (env.DATABASE_URL) {
      databaseStatus = 'unreachable';
    }

    const isHealthy = databaseStatus !== 'unreachable';
    const payload: ApiSuccessResponse<HealthCheckResult> = {
      data: {
        status: isHealthy ? 'ok' : 'degraded',
        service: 'explore-cambo-api',
        version: '0.1.0',
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.round(process.uptime()),
        environment: env.NODE_ENV,
        database: {
          status: databaseStatus,
        },
      },
      meta: {
        requestId: req.requestId,
      },
    };
    res.status(isHealthy ? 200 : 503).json(payload);
  });

  return router;
}
