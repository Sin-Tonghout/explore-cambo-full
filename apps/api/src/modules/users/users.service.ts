import type { AuthUserDto, UserRole } from '@explore-cambo/contracts';
import type { UpdateProfileRequestInput } from '@explore-cambo/validation';
import { Prisma } from '../../generated/prisma/client.js';
import { ApiError } from '../../shared/api-error.js';
import { recordAuditLog } from '../../shared/audit.js';
import type { DbClient } from '../../shared/prisma.js';

export class UsersService {
  constructor(private readonly prisma: DbClient) {}

  async updateProfile(
    userId: string,
    input: UpdateProfileRequestInput,
    requestId: string,
  ): Promise<AuthUserDto> {
    try {
      const updated = await this.prisma.user.update({
        where: { id: userId },
        data: {
          ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
          ...(input.username !== undefined ? { username: input.username } : {}),
        },
        include: {
          roles: {
            include: { role: true },
          },
        },
      });

      const changedFields: string[] = [];
      if (input.displayName !== undefined) changedFields.push('displayName');
      if (input.username !== undefined) changedFields.push('username');

      await recordAuditLog(this.prisma, {
        actorId: userId,
        action: 'user.profile_updated',
        entityType: 'user',
        entityId: userId,
        requestId,
        metadata: { fields: changedFields },
      });

      return {
        id: updated.id,
        email: updated.email,
        username: updated.username,
        displayName: updated.displayName,
        roles: updated.roles.map((entry) => entry.role.code as UserRole),
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ApiError(409, 'CONFLICT', 'That username is already in use.');
      }
      throw error;
    }
  }
}
