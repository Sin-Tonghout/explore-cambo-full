import { Router, type Request, type Response } from 'express';
import type { ApiSuccessResponse, AuthUserDto } from '@explore-cambo/contracts';
import { updateProfileRequestSchema } from '@explore-cambo/validation';
import { createRequireAuth } from '../../middleware/auth.js';
import { createCsrfProtection } from '../../middleware/csrf.js';
import type { DbClient } from '../../shared/prisma.js';
import type { UsersService } from './users.service.js';

export interface UsersRouterOptions {
  prisma: DbClient;
  usersService: UsersService;
  csrfSecret: string;
}

export function createUsersRouter(options: UsersRouterOptions): Router {
  const router = Router();
  const requireAuth = createRequireAuth(options.prisma);
  const csrfProtection = createCsrfProtection(options.csrfSecret);

  router.get('/me', requireAuth, (req: Request, res: Response) => {
    const auth = req.auth!;
    const payload: ApiSuccessResponse<AuthUserDto> = {
      data: {
        id: auth.userId,
        email: auth.email,
        username: auth.username,
        displayName: auth.displayName,
        roles: auth.roles,
        createdAt: auth.createdAt.toISOString(),
        updatedAt: auth.updatedAt.toISOString(),
      },
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  router.patch('/me', requireAuth, csrfProtection, async (req: Request, res: Response) => {
    const input = updateProfileRequestSchema.parse(req.body);
    const updated = await options.usersService.updateProfile(
      req.auth!.userId,
      input,
      req.requestId,
    );

    const payload: ApiSuccessResponse<AuthUserDto> = {
      data: updated,
      meta: { requestId: req.requestId },
    };
    res.status(200).json(payload);
  });

  return router;
}
