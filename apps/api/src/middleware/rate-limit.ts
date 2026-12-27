import { rateLimit } from 'express-rate-limit';
import type { ApiErrorResponse } from '@explore-cambo/contracts';

export function createAuthRateLimiter(options?: { windowMs?: number; max?: number }) {
  return rateLimit({
    windowMs: options?.windowMs ?? 15 * 60 * 1000,
    max: options?.max ?? 20,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      const body: ApiErrorResponse = {
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many authentication attempts. Please try again later.',
          details: [],
          requestId: req.requestId,
        },
      };
      res.status(429).json(body);
    },
  });
}

export function createCsrfRateLimiter(options?: { windowMs?: number; max?: number }) {
  return rateLimit({
    windowMs: options?.windowMs ?? 5 * 60 * 1000,
    max: options?.max ?? 60,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      const body: ApiErrorResponse = {
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests. Please try again shortly.',
          details: [],
          requestId: req.requestId,
        },
      };
      res.status(429).json(body);
    },
  });
}

export function createCommunityRateLimiter(options?: { windowMs?: number; max?: number }) {
  return rateLimit({
    windowMs: options?.windowMs ?? 10 * 60 * 1000,
    max: options?.max ?? 30,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      const body: ApiErrorResponse = {
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many submissions. Please wait before trying again.',
          details: [],
          requestId: req.requestId,
        },
      };
      res.status(429).json(body);
    },
  });
}
