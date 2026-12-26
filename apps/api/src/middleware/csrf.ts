import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { CookieOptions, NextFunction, Request, Response } from 'express';
import { ApiError } from '../shared/api-error.js';

export const CSRF_COOKIE_NAME = 'ec_csrf';
export const CSRF_HEADER_NAME = 'x-csrf-token';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function signNonce(nonce: string, secret: string): string {
  return createHmac('sha256', secret).update(nonce, 'utf8').digest('hex');
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

export function createCsrfToken(secret: string): string {
  const nonce = randomBytes(24).toString('hex');
  return `${nonce}.${signNonce(nonce, secret)}`;
}

export function verifyCsrfToken(token: string, secret: string): boolean {
  const dotIndex = token.indexOf('.');
  if (dotIndex <= 0 || dotIndex !== token.lastIndexOf('.')) {
    return false;
  }
  const nonce = token.slice(0, dotIndex);
  const signature = token.slice(dotIndex + 1);
  if (!nonce || !signature) {
    return false;
  }
  return safeEqual(signature, signNonce(nonce, secret));
}

export function buildCsrfCookieOptions(options: {
  secure: boolean;
  sameSite: 'lax' | 'strict' | 'none';
}): CookieOptions {
  return {
    httpOnly: false,
    secure: options.secure,
    sameSite: options.sameSite,
    path: '/',
  };
}

export function createCsrfProtection(secret: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (SAFE_METHODS.has(req.method.toUpperCase())) {
      next();
      return;
    }

    const cookieToken =
      typeof req.cookies?.[CSRF_COOKIE_NAME] === 'string'
        ? (req.cookies[CSRF_COOKIE_NAME] as string)
        : '';
    const headerToken = req.header(CSRF_HEADER_NAME) ?? '';

    if (
      !cookieToken ||
      !headerToken ||
      !safeEqual(cookieToken, headerToken) ||
      !verifyCsrfToken(cookieToken, secret)
    ) {
      next(new ApiError(403, 'FORBIDDEN', 'Invalid or missing CSRF token.'));
      return;
    }

    next();
  };
}
