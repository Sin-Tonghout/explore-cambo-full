import type { GeographyImportSummaryDto } from '@explore-cambo/contracts';
import type { GeographyImportRequestInput } from '@explore-cambo/validation';
import { ApiError } from '../../shared/api-error.js';
import { recordAuditLog } from '../../shared/audit.js';
import type { DbClient } from '../../shared/prisma.js';
import { validateGeographyImport } from './geography.validator.js';

export class GeographyImporter {
  constructor(private readonly prisma: DbClient) {}

  async importDataset(
    input: GeographyImportRequestInput,
    context: { actorId?: string | null; requestId?: string },
  ): Promise<GeographyImportSummaryDto> {
    const validation = validateGeographyImport(input.areas);
    if (!validation.valid) {
      throw new ApiError(
        422,
        'UNPROCESSABLE_ENTITY',
        'Geography import dataset failed validation.',
        validation.issues.map((issue) => ({
          field: issue.field ?? issue.officialCode,
          message: issue.message,
          code: 'GEOGRAPHY_INVALID',
        })),
      );
    }

    if (input.dryRun) {
      const existingSource = await this.prisma.geographySource.findUnique({
        where: { versionLabel: input.source.versionLabel },
        select: { id: true },
      });

      let existingCount = 0;
      if (existingSource) {
        existingCount = await this.prisma.administrativeArea.count({
          where: {
            sourceId: existingSource.id,
            officialCode: { in: validation.orderedAreas.map((a) => a.officialCode) },
          },
        });
      }

      return {
        dryRun: true,
        versionLabel: input.source.versionLabel,
        totalReceived: validation.orderedAreas.length,
        createdCount: validation.orderedAreas.length - existingCount,
        updatedCount: existingCount,
      };
    }

    const summary = await this.prisma.$transaction(async (tx) => {
      const source = await tx.geographySource.upsert({
        where: { versionLabel: input.source.versionLabel },
        update: {
          publisher: input.source.publisher,
          title: input.source.title,
          sourceUrl: input.source.sourceUrl ?? null,
          license: input.source.license ?? null,
          publishedAt: input.source.publishedAt ? new Date(input.source.publishedAt) : null,
          effectiveFrom: input.source.effectiveFrom ? new Date(input.source.effectiveFrom) : null,
        },
        create: {
          versionLabel: input.source.versionLabel,
          publisher: input.source.publisher,
          title: input.source.title,
          sourceUrl: input.source.sourceUrl ?? null,
          license: input.source.license ?? null,
          publishedAt: input.source.publishedAt ? new Date(input.source.publishedAt) : null,
          effectiveFrom: input.source.effectiveFrom ? new Date(input.source.effectiveFrom) : null,
        },
      });

      const codeToId = new Map<string, string>();
      let createdCount = 0;
      let updatedCount = 0;

      for (const area of validation.orderedAreas) {
        const parentId = area.parentCode ? (codeToId.get(area.parentCode) ?? null) : null;
        if (area.parentCode && !parentId) {
          throw new ApiError(
            500,
            'INTERNAL_ERROR',
            `Topological order error: parent "${area.parentCode}" missing.`,
          );
        }

        const existing = await tx.administrativeArea.findUnique({
          where: {
            sourceId_officialCode: {
              sourceId: source.id,
              officialCode: area.officialCode,
            },
          },
          select: { id: true },
        });

        const saved = await tx.administrativeArea.upsert({
          where: {
            sourceId_officialCode: {
              sourceId: source.id,
              officialCode: area.officialCode,
            },
          },
          update: {
            nameEn: area.nameEn,
            nameKm: area.nameKm,
            areaType: area.areaType,
            parentId,
            effectiveFrom: area.effectiveFrom ? new Date(area.effectiveFrom) : null,
            effectiveTo: area.effectiveTo ? new Date(area.effectiveTo) : null,
            isActive: area.isActive ?? true,
          },
          create: {
            sourceId: source.id,
            officialCode: area.officialCode,
            nameEn: area.nameEn,
            nameKm: area.nameKm,
            areaType: area.areaType,
            parentId,
            effectiveFrom: area.effectiveFrom ? new Date(area.effectiveFrom) : null,
            effectiveTo: area.effectiveTo ? new Date(area.effectiveTo) : null,
            isActive: area.isActive ?? true,
          },
          select: { id: true },
        });

        if (existing) {
          updatedCount += 1;
        } else {
          createdCount += 1;
        }

        codeToId.set(area.officialCode, saved.id);
      }

      return {
        dryRun: false,
        versionLabel: source.versionLabel,
        totalReceived: validation.orderedAreas.length,
        createdCount,
        updatedCount,
      } satisfies GeographyImportSummaryDto;
    });

    await recordAuditLog(this.prisma, {
      actorId: context.actorId ?? null,
      action: 'geography.imported',
      entityType: 'geography_source',
      requestId: context.requestId,
      metadata: {
        versionLabel: summary.versionLabel,
        totalReceived: summary.totalReceived,
        createdCount: summary.createdCount,
        updatedCount: summary.updatedCount,
      },
    });

    return summary;
  }
}
