import { Router, type CookieOptions, type Request, type Response } from 'express';
import type { ApiSuccessResponse, AuthUserDto, CsrfTokenDto } from '@explore-cambo/contracts';
import { loginRequestSchema, registerRequestSchema } from '@explore-cambo/validation';
import type { AppEnv } from '../../config/env.js';
import {
  buildCsrfCookieOptions,
  createCsrfProtection,
  createCsrfToken,
  CSRF_COOKIE_NAME,
} from '../../middleware/csrf.js';
import { createAuthRateLimiter, createCsrfRateLimiter } from '../../middleware/rate-limit.js';
import type { AuthService } from './auth.service.js';
import { SESSION_COOKIE_NAME } from './session-token.js';

export interface AuthRouterOptions {
  env: AppEnv;
  authService: AuthService;
  csrfSecret: string;
  authRateLimitMax?: number;
  csrfRateLimitMax?: number;
}

function buildSessionCookieOptions(env: AppEnv, expiresAt?: Date): CookieOptions {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
    ...(expiresAt ? { expires: expiresAt } : {}),
  };
}

export function createAuthRouter(options: AuthRouterOptions): Router {
  const router = Router();
  const csrfProtection = createCsrfProtection(options.csrfSecret);
  const authLimiter = createAuthRateLimiter(
    options.authRateLimitMax ? { max: options.authRateLimitMax } : undefined,
  );
  const csrfLimiter = createCsrfRateLimiter(
    options.csrfRateLimitMax ? { max: options.csrfRateLimitMax } : undefined,
  );

  router.get('/csrf', csrfLimiter, (req: Request, res: Response) => {
    const csrfToken = createCsrfToken(options.csrfSecret);
    res.cookie(
      CSRF_COOKIE_NAME,
      csrfToken,
      buildCsrfCookieOptions({
        secure: options.env.COOKIE_SECURE,
        sameSite: options.env.COOKIE_SAME_SITE,
      }),
    );

    const payload: ApiSuccessResponse<CsrfTokenDto> = {
      data: { csrfToken },
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  router.post('/register', authLimiter, csrfProtection, async (req: Request, res: Response) => {
    const input = registerRequestSchema.parse(req.body);
    const previousSessionToken =
      typeof req.cookies?.[SESSION_COOKIE_NAME] === 'string'
        ? (req.cookies[SESSION_COOKIE_NAME] as string)
        : undefined;

    const result = await options.authService.register(input, {
      requestId: req.requestId,
      previousSessionToken,
      userAgent: req.header('user-agent'),
    });

    res.cookie(
      SESSION_COOKIE_NAME,
      result.rawSessionToken,
      buildSessionCookieOptions(options.env, result.expiresAt),
    );

    const payload: ApiSuccessResponse<AuthUserDto> = {
      data: result.user,
      meta: { requestId: req.requestId },
    };
    res.status(201).json(payload);
  });

  router.post('/login', authLimiter, csrfProtection, async (req: Request, res: Response) => {
    const input = loginRequestSchema.parse(req.body);
    const previousSessionToken =
      typeof req.cookies?.[SESSION_COOKIE_NAME] === 'string'
        ? (req.cookies[SESSION_COOKIE_NAME] as string)
        : undefined;

    const result = await options.authService.login(input, {
      requestId: req.requestId,
      previousSessionToken,
      userAgent: req.header('user-agent'),
    });

    res.cookie(
      SESSION_COOKIE_NAME,
      result.rawSessionToken,
      buildSessionCookieOptions(options.env, result.expiresAt),
    );

    const payload: ApiSuccessResponse<AuthUserDto> = {
      data: result.user,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  router.post('/logout', csrfProtection, async (req: Request, res: Response) => {
    const rawSessionToken =
      typeof req.cookies?.[SESSION_COOKIE_NAME] === 'string'
        ? (req.cookies[SESSION_COOKIE_NAME] as string)
        : undefined;

    await options.authService.logout(rawSessionToken, req.requestId);
    res.clearCookie(SESSION_COOKIE_NAME, buildSessionCookieOptions(options.env));
    res.status(204).end();
  });

  return router;
}
