import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { AppEnv } from './config/env.js';
import { createErrorHandler, notFoundHandler } from './middleware/error-handler.js';
import { requestIdMiddleware } from './middleware/request-id.js';
import { createAdminRouter } from './modules/admin/admin.routes.js';
import { createCategoriesRouter, createInterestsRouter } from './modules/places/places.routes.js';
import { AdminService } from './modules/admin/admin.service.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { AuthService } from './modules/auth/auth.service.js';
import {
  createExchangeRatesRouter,
  createTripBudgetsRouter,
} from './modules/budgets/budgets.routes.js';
import { BudgetsService } from './modules/budgets/budgets.service.js';
import {
  createPlaceCommunityRouter,
  createReportsRouter,
  createStoriesRouter,
  createSubmissionsRouter,
  createUserCommunityRouter,
} from './modules/community/community.routes.js';
import { CommunityService } from './modules/community/community.service.js';
import { GeographyImporter } from './modules/geography/geography.importer.js';
import { createAreasRouter, createProvincesRouter } from './modules/geography/geography.routes.js';
import { GeographyService } from './modules/geography/geography.service.js';
import { createHealthRouter, type DatabaseHealthCheck } from './modules/health/health.routes.js';
import { createPlacesRouter, createSearchRouter } from './modules/places/places.routes.js';
import { PlacesService } from './modules/places/places.service.js';
import { createRecommendationsRouter } from './modules/recommendations/recommendations.routes.js';
import { RecommendationsService } from './modules/recommendations/recommendations.service.js';
import { createRoutingRouter } from './modules/routing/routing.routes.js';
import { RoutingService } from './modules/routing/routing.service.js';
import type { RoutingProvider } from './modules/routing/routing.types.js';
import { createSharedTripsRouter, createTripsRouter } from './modules/trips/trips.routes.js';
import { TripsService } from './modules/trips/trips.service.js';
import { createUsersRouter } from './modules/users/users.routes.js';
import { UsersService } from './modules/users/users.service.js';
import { createLogger, type Logger } from './shared/logger.js';
import type { DbClient } from './shared/prisma.js';

export interface CreateAppOptions {
  logger?: Logger;
  prisma?: DbClient;
  checkDatabase?: DatabaseHealthCheck;
  routingProvider?: RoutingProvider;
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

  const routingService = new RoutingService(options.routingProvider);
  const routingAvailable = Boolean(options.routingProvider);

  app.use('/api/v1/health', createHealthRouter(env, options.checkDatabase));
  app.use('/api/v1/routing', createRoutingRouter(routingService));

  const csrfSecret = options.csrfSecret ?? env.CSRF_SECRET;
  if (options.prisma) {
    const geographyService = new GeographyService(options.prisma);
    const geographyImporter = new GeographyImporter(options.prisma);
    const placesService = new PlacesService(options.prisma, geographyService);
    const adminService = new AdminService(options.prisma);
    const budgetsService = new BudgetsService(options.prisma);
    const communityService = new CommunityService(options.prisma);
    const recommendationsService = new RecommendationsService(options.prisma, geographyService);
    const tripsService = new TripsService(
      options.prisma,
      recommendationsService,
      routingService,
      routingAvailable,
    );

    app.use('/api/v1/provinces', createProvincesRouter(geographyService));
    app.use('/api/v1/areas', createAreasRouter(geographyService));
    app.use('/api/v1/places', createPlacesRouter(placesService));
    app.use('/api/v1/search', createSearchRouter(placesService));
    app.use('/api/v1/categories', createCategoriesRouter(placesService));
    app.use('/api/v1/interests', createInterestsRouter(placesService));
    app.use('/api/v1/exchange-rates', createExchangeRatesRouter(budgetsService));
    app.use('/api/v1/shared-trips', createSharedTripsRouter(tripsService));
    app.use('/api/v1/recommendations', createRecommendationsRouter(recommendationsService));

    if (csrfSecret) {
      const authService = new AuthService(options.prisma, logger);
      const usersService = new UsersService(options.prisma);
      const communityDeps = { prisma: options.prisma, csrfSecret, communityService };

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
      app.use('/api/v1/users', createUserCommunityRouter(communityDeps));
      app.use('/api/v1/places', createPlaceCommunityRouter(communityDeps));
      app.use('/api/v1/stories', createStoriesRouter(communityDeps));
      app.use('/api/v1/submissions', createSubmissionsRouter(communityDeps));
      app.use('/api/v1/reports', createReportsRouter(communityDeps));

      app.use(
        '/api/v1/admin',
        createAdminRouter({
          prisma: options.prisma,
          csrfSecret,
          geographyImporter,
          placesService,
          adminService,
          budgetsService,
          communityService,
        }),
      );

      app.use(
        '/api/v1/trips',
        createTripsRouter({
          prisma: options.prisma,
          csrfSecret,
          tripsService,
        }),
      );
      app.use(
        '/api/v1/trips',
        createTripBudgetsRouter({
          prisma: options.prisma,
          csrfSecret,
          budgetsService,
        }),
      );
    }
  }

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));

  return app;
}
