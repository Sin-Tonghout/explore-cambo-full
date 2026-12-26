import type { AuthUserDto, UserRole } from '@explore-cambo/contracts';
import type { LoginRequestInput, RegisterRequestInput } from '@explore-cambo/validation';
import { Prisma } from '../../generated/prisma/client.js';
import { ApiError } from '../../shared/api-error.js';
import { recordAuditLog } from '../../shared/audit.js';
import type { DbClient } from '../../shared/prisma.js';
import type { Logger } from '../../shared/logger.js';
import { getDummyPasswordHash, hashPassword, verifyPassword } from './password.js';
import { generateSessionToken, hashSessionToken, SESSION_TTL_MS } from './session-token.js';

export interface AuthSessionResult {
  user: AuthUserDto;
  rawSessionToken: string;
  expiresAt: Date;
}

function serializeUser(user: {
  id: string;
  email: string;
  username: string | null;
  displayName: string;
  createdAt: Date;
  updatedAt: Date;
  roles: Array<{ role: { code: string } }>;
}): AuthUserDto {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    displayName: user.displayName,
    roles: user.roles.map((entry) => entry.role.code as UserRole),
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export class AuthService {
  constructor(
    private readonly prisma: DbClient,
    private readonly logger: Logger,
  ) {}

  async register(
    input: RegisterRequestInput,
    context: { requestId: string; previousSessionToken?: string; userAgent?: string },
  ): Promise<AuthSessionResult> {
    const passwordHash = await hashPassword(input.password);
    const rawSessionToken = generateSessionToken();
    const tokenHash = hashSessionToken(rawSessionToken);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    try {
      const user = await this.prisma.$transaction(async (tx) => {
        if (context.previousSessionToken) {
          await tx.session.updateMany({
            where: {
              tokenHash: hashSessionToken(context.previousSessionToken),
              revokedAt: null,
            },
            data: { revokedAt: new Date() },
          });
        }

        const travelerRole = await tx.role.findUnique({
          where: { code: 'traveler' },
        });
        if (!travelerRole) {
          throw new ApiError(500, 'INTERNAL_ERROR', 'Default traveler role is not configured.');
        }

        const created = await tx.user.create({
          data: {
            email: input.email,
            username: input.username ?? null,
            passwordHash,
            displayName: input.displayName,
            status: 'active',
            roles: {
              create: {
                roleId: travelerRole.id,
              },
            },
          },
          include: {
            roles: {
              include: { role: true },
            },
          },
        });

        await tx.session.create({
          data: {
            userId: created.id,
            tokenHash,
            expiresAt,
            metadata: context.userAgent
              ? { userAgent: context.userAgent.slice(0, 255) }
              : undefined,
          },
        });

        return created;
      });

      await recordAuditLog(this.prisma, {
        actorId: user.id,
        action: 'auth.registered',
        entityType: 'user',
        entityId: user.id,
        requestId: context.requestId,
      });

      this.logger.info('User registered', { requestId: context.requestId, userId: user.id });

      return {
        user: serializeUser(user),
        rawSessionToken,
        expiresAt,
      };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ApiError(409, 'CONFLICT', 'An account could not be created with those details.');
      }
      throw error;
    }
  }

  async login(
    input: LoginRequestInput,
    context: { requestId: string; previousSessionToken?: string; userAgent?: string },
  ): Promise<AuthSessionResult> {
    const user = await this.prisma.user.findUnique({
      where: { email: input.email },
      include: {
        roles: {
          include: { role: true },
        },
      },
    });

    const passwordMatches = user
      ? await verifyPassword(input.password, user.passwordHash)
      : await verifyPassword(input.password, await getDummyPasswordHash());

    if (!user || !passwordMatches || user.status !== 'active') {
      await recordAuditLog(this.prisma, {
        actorId: user?.id ?? null,
        action: 'auth.login_failed',
        entityType: 'user',
        entityId: user?.id ?? null,
        requestId: context.requestId,
      });
      this.logger.warn('Failed login attempt', { requestId: context.requestId });
      throw new ApiError(401, 'UNAUTHORIZED', 'Invalid email or password.');
    }

    const rawSessionToken = generateSessionToken();
    const tokenHash = hashSessionToken(rawSessionToken);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    await this.prisma.$transaction(async (tx) => {
      if (context.previousSessionToken) {
        await tx.session.updateMany({
          where: {
            tokenHash: hashSessionToken(context.previousSessionToken),
            revokedAt: null,
          },
          data: { revokedAt: new Date() },
        });
      }

      await tx.session.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
          metadata: context.userAgent ? { userAgent: context.userAgent.slice(0, 255) } : undefined,
        },
      });
    });

    await recordAuditLog(this.prisma, {
      actorId: user.id,
      action: 'auth.login_succeeded',
      entityType: 'user',
      entityId: user.id,
      requestId: context.requestId,
    });

    this.logger.info('User logged in', { requestId: context.requestId, userId: user.id });

    return {
      user: serializeUser(user),
      rawSessionToken,
      expiresAt,
    };
  }

  async logout(rawSessionToken: string | undefined, requestId: string): Promise<void> {
    if (!rawSessionToken) {
      return;
    }

    const tokenHash = hashSessionToken(rawSessionToken);
    const existing = await this.prisma.session.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, revokedAt: true },
    });

    if (!existing || existing.revokedAt !== null) {
      return;
    }

    await this.prisma.session.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    });

    await recordAuditLog(this.prisma, {
      actorId: existing.userId,
      action: 'auth.logout',
      entityType: 'session',
      entityId: existing.id,
      requestId,
    });

    this.logger.info('User logged out', { requestId, userId: existing.userId });
  }
}
