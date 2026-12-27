import type {
  AdminOverviewDto,
  AdminUserDto,
  AuditLogDto,
  CategoryDto,
  InterestDto,
  MediaAssetDto,
  ModerationLogDto,
  PlaceStatus,
  RightsStatus,
  SourceDto,
  UserRole,
  VerificationRecordDto,
} from '@explore-cambo/contracts';
import type {
  AdminListLogsQuery,
  AdminListMediaQuery,
  AdminListUsersQuery,
  CreateCategoryRequestInput,
  CreateInterestRequestInput,
  CreateSourceRequestInput,
  CreateVerificationRequestInput,
  UpdateMediaRightsRequestInput,
} from '@explore-cambo/validation';
import { Prisma } from '../../generated/prisma/client.js';
import { ApiError } from '../../shared/api-error.js';
import { recordAuditLog } from '../../shared/audit.js';
import type { DbClient } from '../../shared/prisma.js';
import {
  serializeCategory,
  serializeInterest,
  serializeSource,
  serializeVerification,
} from '../places/places.presenter.js';

export class AdminService {
  constructor(private readonly prisma: DbClient) {}

  async createCategory(
    input: CreateCategoryRequestInput,
    context: { actorId: string; requestId: string },
  ): Promise<CategoryDto> {
    try {
      const created = await this.prisma.category.create({
        data: {
          slug: input.slug,
          nameEn: input.nameEn,
          nameKm: input.nameKm,
          parentId: input.parentId ?? null,
          isActive: input.isActive,
        },
      });

      await recordAuditLog(this.prisma, {
        actorId: context.actorId,
        action: 'category.created',
        entityType: 'category',
        entityId: created.id,
        requestId: context.requestId,
        metadata: { slug: created.slug },
      });

      return serializeCategory(created);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ApiError(409, 'CONFLICT', 'A category with that slug already exists.');
      }
      throw error;
    }
  }

  async createInterest(
    input: CreateInterestRequestInput,
    context: { actorId: string; requestId: string },
  ): Promise<InterestDto> {
    try {
      const created = await this.prisma.interest.create({
        data: {
          slug: input.slug,
          nameEn: input.nameEn,
          nameKm: input.nameKm,
        },
      });

      await recordAuditLog(this.prisma, {
        actorId: context.actorId,
        action: 'interest.created',
        entityType: 'interest',
        entityId: created.id,
        requestId: context.requestId,
        metadata: { slug: created.slug },
      });

      return serializeInterest(created);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ApiError(409, 'CONFLICT', 'An interest with that slug already exists.');
      }
      throw error;
    }
  }

  async listSources(): Promise<SourceDto[]> {
    const rows = await this.prisma.source.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map(serializeSource);
  }

  async createSource(
    input: CreateSourceRequestInput,
    context: { actorId: string; requestId: string },
  ): Promise<SourceDto> {
    const created = await this.prisma.source.create({
      data: {
        publisher: input.publisher,
        title: input.title,
        sourceUrl: input.sourceUrl ?? null,
        sourceType: input.sourceType,
        accessedAt: new Date(input.accessedAt),
      },
    });

    await recordAuditLog(this.prisma, {
      actorId: context.actorId,
      action: 'source.created',
      entityType: 'source',
      entityId: created.id,
      requestId: context.requestId,
      metadata: { publisher: created.publisher, sourceType: created.sourceType },
    });

    return serializeSource(created);
  }

  async createVerification(
    input: CreateVerificationRequestInput,
    context: { actorId: string; requestId: string },
  ): Promise<VerificationRecordDto> {
    if (input.sourceId) {
      const source = await this.prisma.source.findUnique({
        where: { id: input.sourceId },
        select: { id: true },
      });
      if (!source) {
        throw new ApiError(422, 'UNPROCESSABLE_ENTITY', 'Referenced sourceId does not exist.');
      }
    }

    const created = await this.prisma.verificationRecord.create({
      data: {
        entityType: input.entityType,
        entityId: input.entityId,
        sourceId: input.sourceId ?? null,
        verifiedById: context.actorId,
        status: input.status,
        verifiedAt: input.verifiedAt
          ? new Date(input.verifiedAt)
          : input.status === 'verified'
            ? new Date()
            : null,
        notes: input.notes ?? null,
      },
      include: { source: true },
    });

    await recordAuditLog(this.prisma, {
      actorId: context.actorId,
      action: 'verification.recorded',
      entityType: input.entityType,
      entityId: input.entityId,
      requestId: context.requestId,
      metadata: { status: input.status, sourceId: input.sourceId ?? null },
    });

    return serializeVerification(created);
  }

  async getOverview(): Promise<AdminOverviewDto> {
    const [
      placeGroups,
      areasCount,
      usersCount,
      pendingReviews,
      pendingStories,
      pendingSubmissions,
      openReports,
      mediaPendingReview,
    ] = await this.prisma.$transaction([
      this.prisma.place.groupBy({
        by: ['status'],
        _count: { _all: true },
        orderBy: { status: 'asc' },
      }),
      this.prisma.administrativeArea.count({ where: { isActive: true } }),
      this.prisma.user.count({ where: { status: 'active' } }),
      this.prisma.review.count({ where: { status: 'pending' } }),
      this.prisma.story.count({ where: { status: 'pending' } }),
      this.prisma.placeSubmission.count({ where: { status: 'pending' } }),
      this.prisma.report.count({ where: { status: 'open' } }),
      this.prisma.media.count({ where: { rightsStatus: 'pending_review' } }),
    ]);

    const placesByStatus: Record<PlaceStatus, number> = {
      draft: 0,
      pending_review: 0,
      verified: 0,
      stale: 0,
      rejected: 0,
      archived: 0,
    };
    for (const group of placeGroups) {
      const count =
        typeof group._count === 'object' && group._count !== null ? (group._count._all ?? 0) : 0;
      placesByStatus[group.status as PlaceStatus] = count;
    }

    return {
      placesByStatus,
      areasCount,
      usersCount,
      pendingModeration: {
        reviews: pendingReviews,
        stories: pendingStories,
        submissions: pendingSubmissions,
        total: pendingReviews + pendingStories + pendingSubmissions,
      },
      openReports,
      mediaPendingReview,
    };
  }

  private serializeAdminUser(user: {
    id: string;
    email: string;
    username: string | null;
    displayName: string;
    status: string;
    createdAt: Date;
    updatedAt: Date;
    roles: Array<{ role: { code: string } }>;
  }): AdminUserDto {
    return {
      id: user.id,
      email: user.email,
      username: user.username,
      displayName: user.displayName,
      status: user.status as AdminUserDto['status'],
      roles: user.roles.map((r) => r.role.code as UserRole),
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }

  async listUsers(query: AdminListUsersQuery): Promise<{
    items: AdminUserDto[];
    total: number;
  }> {
    const where: Prisma.UserWhereInput = {
      ...(query.q
        ? {
            OR: [
              { email: { contains: query.q } },
              { displayName: { contains: query.q } },
              { username: { contains: query.q } },
            ],
          }
        : {}),
      ...(query.role
        ? {
            roles: {
              some: {
                role: { code: query.role },
              },
            },
          }
        : {}),
    };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        include: { roles: { include: { role: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.user.count({ where }),
    ]);

    return { items: rows.map((row) => this.serializeAdminUser(row)), total };
  }

  async assignUserRole(
    userId: string,
    roleCode: UserRole,
    context: { actorId: string; requestId: string },
  ): Promise<AdminUserDto> {
    const [targetUser, role] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } }),
      this.prisma.role.findUnique({ where: { code: roleCode } }),
    ]);

    if (!targetUser) {
      throw new ApiError(404, 'NOT_FOUND', 'User not found.');
    }
    if (!role) {
      throw new ApiError(422, 'UNPROCESSABLE_ENTITY', 'Role does not exist.');
    }

    await this.prisma.userRole.upsert({
      where: { userId_roleId: { userId, roleId: role.id } },
      update: {},
      create: {
        userId,
        roleId: role.id,
        assignedById: context.actorId,
      },
    });

    await recordAuditLog(this.prisma, {
      actorId: context.actorId,
      action: 'user.role_assigned',
      entityType: 'user',
      entityId: userId,
      requestId: context.requestId,
      metadata: { role: roleCode },
    });

    const updated = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { roles: { include: { role: true } } },
    });
    return this.serializeAdminUser(updated);
  }

  async removeUserRole(
    userId: string,
    roleCode: UserRole,
    context: { actorId: string; requestId: string },
  ): Promise<AdminUserDto> {
    const [targetUser, role] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        include: { roles: { include: { role: true } } },
      }),
      this.prisma.role.findUnique({ where: { code: roleCode } }),
    ]);

    if (!targetUser) {
      throw new ApiError(404, 'NOT_FOUND', 'User not found.');
    }
    if (!role) {
      throw new ApiError(422, 'UNPROCESSABLE_ENTITY', 'Role does not exist.');
    }

    if (roleCode === 'admin') {
      if (userId === context.actorId) {
        throw new ApiError(422, 'UNPROCESSABLE_ENTITY', 'You cannot remove your own admin role.');
      }
      const adminCount = await this.prisma.userRole.count({
        where: { roleId: role.id },
      });
      if (adminCount <= 1) {
        throw new ApiError(
          422,
          'UNPROCESSABLE_ENTITY',
          'Cannot remove the last remaining administrator role.',
        );
      }
    }

    await this.prisma.userRole.deleteMany({
      where: { userId, roleId: role.id },
    });

    await recordAuditLog(this.prisma, {
      actorId: context.actorId,
      action: 'user.role_removed',
      entityType: 'user',
      entityId: userId,
      requestId: context.requestId,
      metadata: { role: roleCode },
    });

    const updated = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { roles: { include: { role: true } } },
    });
    return this.serializeAdminUser(updated);
  }

  async listAuditLogs(query: AdminListLogsQuery): Promise<{
    items: AuditLogDto[];
    total: number;
  }> {
    const where: Prisma.AuditLogWhereInput = {
      ...(query.entityType ? { entityType: query.entityType } : {}),
      ...(query.action ? { action: { contains: query.action } } : {}),
    };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        include: { actor: { select: { displayName: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return {
      items: rows.map((row) => ({
        id: row.id,
        actorId: row.actorId,
        actorName: row.actor?.displayName ?? null,
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        metadata:
          row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
            ? (row.metadata as Record<string, unknown>)
            : null,
        requestId: row.requestId,
        createdAt: row.createdAt.toISOString(),
      })),
      total,
    };
  }

  async listModerationLogs(query: AdminListLogsQuery): Promise<{
    items: ModerationLogDto[];
    total: number;
  }> {
    const where: Prisma.ModerationLogWhereInput = {
      ...(query.entityType ? { entityType: query.entityType } : {}),
      ...(query.action ? { action: { contains: query.action } } : {}),
    };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.moderationLog.findMany({
        where,
        include: { moderator: { select: { displayName: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.moderationLog.count({ where }),
    ]);

    return {
      items: rows.map((row) => ({
        id: row.id,
        moderatorId: row.moderatorId,
        moderatorName: row.moderator.displayName,
        entityType: row.entityType,
        entityId: row.entityId,
        action: row.action,
        reason: row.reason,
        createdAt: row.createdAt.toISOString(),
      })),
      total,
    };
  }

  private serializeMedia(row: {
    id: string;
    storageKey: string;
    originalFilename: string;
    mimeType: string;
    sizeBytes: number;
    creator: string | null;
    sourceUrl: string | null;
    license: string | null;
    attribution: string | null;
    rightsStatus: string;
    uploadedById: string | null;
    createdAt: Date;
  }): MediaAssetDto {
    return {
      id: row.id,
      storageKey: row.storageKey,
      originalFilename: row.originalFilename,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      creator: row.creator,
      sourceUrl: row.sourceUrl,
      license: row.license,
      attribution: row.attribution,
      rightsStatus: row.rightsStatus as RightsStatus,
      uploadedById: row.uploadedById,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async listMedia(query: AdminListMediaQuery): Promise<{
    items: MediaAssetDto[];
    total: number;
  }> {
    const where: Prisma.MediaWhereInput = query.rightsStatus
      ? { rightsStatus: query.rightsStatus }
      : {};

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.media.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.media.count({ where }),
    ]);

    return { items: rows.map((row) => this.serializeMedia(row)), total };
  }

  async updateMediaRights(
    mediaId: string,
    input: UpdateMediaRightsRequestInput,
    context: { actorId: string; requestId: string },
  ): Promise<MediaAssetDto> {
    const existing = await this.prisma.media.findUnique({ where: { id: mediaId } });
    if (!existing) {
      throw new ApiError(404, 'NOT_FOUND', 'Media asset not found.');
    }

    const nextLicense = input.license !== undefined ? input.license : existing.license;
    const nextAttribution =
      input.attribution !== undefined ? input.attribution : existing.attribution;
    const nextStatus = input.rightsStatus ?? (existing.rightsStatus as RightsStatus);

    if (nextStatus === 'cleared' && (!nextLicense?.trim() || !nextAttribution?.trim())) {
      throw new ApiError(
        422,
        'UNPROCESSABLE_ENTITY',
        'Clearing media rights requires both license and attribution metadata.',
      );
    }

    const updated = await this.prisma.media.update({
      where: { id: mediaId },
      data: {
        ...(input.rightsStatus !== undefined ? { rightsStatus: input.rightsStatus } : {}),
        ...(input.creator !== undefined ? { creator: input.creator } : {}),
        ...(input.sourceUrl !== undefined ? { sourceUrl: input.sourceUrl } : {}),
        ...(input.license !== undefined ? { license: input.license } : {}),
        ...(input.attribution !== undefined ? { attribution: input.attribution } : {}),
      },
    });

    await recordAuditLog(this.prisma, {
      actorId: context.actorId,
      action: 'media.rights_updated',
      entityType: 'media',
      entityId: mediaId,
      requestId: context.requestId,
      metadata: {
        previousStatus: existing.rightsStatus,
        nextStatus: updated.rightsStatus,
      },
    });

    return this.serializeMedia(updated);
  }
}
