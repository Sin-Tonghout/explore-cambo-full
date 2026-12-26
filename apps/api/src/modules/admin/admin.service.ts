import type {
  CategoryDto,
  InterestDto,
  SourceDto,
  VerificationRecordDto,
} from '@explore-cambo/contracts';
import type {
  CreateCategoryRequestInput,
  CreateInterestRequestInput,
  CreateSourceRequestInput,
  CreateVerificationRequestInput,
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
}
