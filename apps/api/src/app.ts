import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { AppEnv } from './config/env.js';
import { createErrorHandler, notFoundHandler } from './middleware/error-handler.js';
import { requestIdMiddleware } from './middleware/request-id.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { AuthService } from './modules/auth/auth.service.js';
import { createHealthRouter, type DatabaseHealthCheck } from './modules/health/health.routes.js';
import { createUsersRouter } from './modules/users/users.routes.js';
import { UsersService } from './modules/users/users.service.js';
import { createLogger, type Logger } from './shared/logger.js';
import type { DbClient } from './shared/prisma.js';

export interface CreateAppOptions {
  logger?: Logger;
  prisma?: DbClient;
  checkDatabase?: DatabaseHealthCheck;
  csrfSecret?: string;
  authRateLimitMax?: number;
  csrfRateLimitMax?: number;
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
  app.use(cookieParser());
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

  const csrfSecret = options.csrfSecret ?? env.CSRF_SECRET;
  if (options.prisma && csrfSecret) {
    const authService = new AuthService(options.prisma, logger);
    const usersService = new UsersService(options.prisma);

    app.use(
      '/api/v1/auth',
      createAuthRouter({
        env,
        authService,
        csrfSecret,
        authRateLimitMax: options.authRateLimitMax,
        csrfRateLimitMax: options.csrfRateLimitMax,
      }),
    );

    app.use(
      '/api/v1/users',
      createUsersRouter({
        prisma: options.prisma,
        usersService,
        csrfSecret,
      }),
    );
  }

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));

  return app;
}
