import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { AppEnv } from './config/env.js';
import { createErrorHandler, notFoundHandler } from './middleware/error-handler.js';
import { requestIdMiddleware } from './middleware/request-id.js';
import { createHealthRouter, type DatabaseHealthCheck } from './modules/health/health.routes.js';
import { createLogger, type Logger } from './shared/logger.js';

export interface CreateAppOptions {
  logger?: Logger;
  checkDatabase?: DatabaseHealthCheck;
}

export function createApp(env: AppEnv, options: CreateAppOptions = {}): Express {
  const logger = options.logger ?? createLogger(env.LOG_LEVEL, env.NODE_ENV === 'test');
  const app = express();

  app.disable('x-powered-by');
  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(
    cors({
      origin: env.WEB_ORIGIN,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  app.use((req, res, next) => {
    const startMs = Date.now();
    res.on('finish', () => {
      logger.info('HTTP request completed', {
        requestId: req.requestId,
        method: req.method,
        path: req.originalUrl,
        statusCode: res.statusCode,
        durationMs: Date.now() - startMs,
      });
    });
    next();
  });

  app.use('/api/v1/health', createHealthRouter(env, options.checkDatabase));

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));

  return app;
}
