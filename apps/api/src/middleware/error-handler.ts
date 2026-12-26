import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import type { ApiErrorResponse } from '@explore-cambo/contracts';
import { ApiError } from '../shared/api-error.js';
import type { Logger } from '../shared/logger.js';

export function notFoundHandler(req: Request, res: Response): void {
  const body: ApiErrorResponse = {
    error: {
      code: 'NOT_FOUND',
      message: 'The requested resource was not found.',
      details: [],
      requestId: req.requestId,
    },
  };
  res.status(404).json(body);
}

export function createErrorHandler(logger: Logger) {
  return (err: unknown, req: Request, res: Response, _next: NextFunction): void => {
    if (err instanceof ApiError) {
      const body: ApiErrorResponse = {
        error: {
          code: err.code,
          message: err.message,
          details: err.details,
          requestId: req.requestId,
        },
      };
      res.status(err.statusCode).json(body);
      return;
    }

    if (err instanceof ZodError) {
      const body: ApiErrorResponse = {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'The request could not be processed.',
          details: err.issues.map((issue) => ({
            field: issue.path.join('.') || undefined,
            message: issue.message,
            code: issue.code,
          })),
          requestId: req.requestId,
        },
      };
      res.status(400).json(body);
      return;
    }

    if (
      err instanceof SyntaxError &&
      'status' in err &&
      (err as { status?: number }).status === 400
    ) {
      const body: ApiErrorResponse = {
        error: {
          code: 'BAD_REQUEST',
          message: 'Malformed JSON request body.',
          details: [],
          requestId: req.requestId,
        },
      };
      res.status(400).json(body);
      return;
    }

    logger.error('Unhandled API error', {
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      errorName: err instanceof Error ? err.name : typeof err,
      errorMessage: err instanceof Error ? err.message : 'Unknown error',
    });

    const body: ApiErrorResponse = {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred.',
        details: [],
        requestId: req.requestId,
      },
    };
    res.status(500).json(body);
  };
}
