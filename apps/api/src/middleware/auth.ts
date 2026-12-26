import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '@explore-cambo/contracts';
import { ApiError } from '../shared/api-error.js';
import type { DbClient } from '../shared/prisma.js';
import { hashSessionToken, SESSION_COOKIE_NAME } from '../modules/auth/session-token.js';

export interface AuthenticatedPrincipal {
  userId: string;
  sessionId: string;
  email: string;
  username: string | null;
  displayName: string;
  roles: UserRole[];
  createdAt: Date;
  updatedAt: Date;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthenticatedPrincipal;
    }
  }
}

export function createRequireAuth(prisma: DbClient) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const rawToken =
      typeof req.cookies?.[SESSION_COOKIE_NAME] === 'string'
        ? (req.cookies[SESSION_COOKIE_NAME] as string)
        : '';

    if (!rawToken) {
      next(new ApiError(401, 'UNAUTHORIZED', 'Authentication is required.'));
      return;
    }

    const tokenHash = hashSessionToken(rawToken);
    const now = new Date();

    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            roles: {
              include: { role: true },
            },
          },
        },
      },
    });

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt <= now ||
      session.user.status !== 'active'
    ) {
      next(new ApiError(401, 'UNAUTHORIZED', 'Authentication is required.'));
      return;
    }

    req.auth = {
      userId: session.user.id,
      sessionId: session.id,
      email: session.user.email,
      username: session.user.username,
      displayName: session.user.displayName,
      roles: session.user.roles.map((entry) => entry.role.code as UserRole),
      createdAt: session.user.createdAt,
      updatedAt: session.user.updatedAt,
    };

    next();
  };
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new ApiError(401, 'UNAUTHORIZED', 'Authentication is required.'));
      return;
    }

    const hasAllowedRole = req.auth.roles.some((role) => allowedRoles.includes(role));
    if (!hasAllowedRole) {
      next(new ApiError(403, 'FORBIDDEN', 'You do not have permission to perform this action.'));
      return;
    }

    next();
  };
}
