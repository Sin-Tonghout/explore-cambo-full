import type {
  AdministrativeAreaDetailDto,
  AdministrativeAreaSummaryDto,
  AreaType,
  GeographySourceDto,
} from '@explore-cambo/contracts';
import type { ListAreasQuery } from '@explore-cambo/validation';
import type { Prisma } from '../../generated/prisma/client.js';
import { ApiError } from '../../shared/api-error.js';
import type { DbClient } from '../../shared/prisma.js';

export function serializeAreaSummary(area: {
  id: string;
  officialCode: string;
  nameEn: string;
  nameKm: string;
  areaType: string;
  parentId: string | null;
  isActive: boolean;
}): AdministrativeAreaSummaryDto {
  return {
    id: area.id,
    officialCode: area.officialCode,
    nameEn: area.nameEn,
    nameKm: area.nameKm,
    areaType: area.areaType as AreaType,
    parentId: area.parentId,
    isActive: area.isActive,
  };
}

function serializeGeographySource(source: {
  id: string;
  versionLabel: string;
  publisher: string;
  title: string;
  sourceUrl: string | null;
  license: string | null;
  publishedAt: Date | null;
  effectiveFrom: Date | null;
  importedAt: Date;
}): GeographySourceDto {
  return {
    id: source.id,
    versionLabel: source.versionLabel,
    publisher: source.publisher,
    title: source.title,
    sourceUrl: source.sourceUrl,
    license: source.license,
    publishedAt: source.publishedAt?.toISOString() ?? null,
    effectiveFrom: source.effectiveFrom?.toISOString() ?? null,
    importedAt: source.importedAt.toISOString(),
  };
}

export class GeographyService {
  constructor(private readonly prisma: DbClient) {}

  async listProvinces(): Promise<AdministrativeAreaSummaryDto[]> {
    const rows = await this.prisma.administrativeArea.findMany({
      where: {
        isActive: true,
        areaType: { in: ['capital', 'province'] },
      },
      orderBy: { officialCode: 'asc' },
    });
    return rows.map(serializeAreaSummary);
  }

  async listAreas(query: ListAreasQuery): Promise<{
    items: AdministrativeAreaSummaryDto[];
    total: number;
  }> {
    const where: Prisma.AdministrativeAreaWhereInput = {
      isActive: true,
      ...(query.type ? { areaType: query.type } : {}),
      ...(query.parentId ? { parentId: query.parentId } : {}),
      ...(query.q
        ? {
            OR: [
              { officialCode: { contains: query.q } },
              { nameEn: { contains: query.q } },
              { nameKm: { contains: query.q } },
            ],
          }
        : {}),
    };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.administrativeArea.findMany({
        where,
        orderBy: [{ officialCode: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.administrativeArea.count({ where }),
    ]);

    return { items: rows.map(serializeAreaSummary), total };
  }

  async getAreaById(areaId: string): Promise<AdministrativeAreaDetailDto> {
    const area = await this.prisma.administrativeArea.findUnique({
      where: { id: areaId },
      include: {
        parent: true,
        source: true,
        _count: {
          select: {
            children: {
              where: { isActive: true },
            },
          },
        },
      },
    });

    if (!area || !area.isActive) {
      throw new ApiError(404, 'NOT_FOUND', 'Administrative area not found.');
    }

    return {
      ...serializeAreaSummary(area),
      parent: area.parent ? serializeAreaSummary(area.parent) : null,
      childrenCount: area._count.children,
      source: serializeGeographySource(area.source),
      effectiveFrom: area.effectiveFrom?.toISOString() ?? null,
      effectiveTo: area.effectiveTo?.toISOString() ?? null,
    };
  }

  async listAreaChildren(areaId: string): Promise<AdministrativeAreaSummaryDto[]> {
    const exists = await this.prisma.administrativeArea.findUnique({
      where: { id: areaId },
      select: { id: true, isActive: true },
    });

    if (!exists || !exists.isActive) {
      throw new ApiError(404, 'NOT_FOUND', 'Administrative area not found.');
    }

    const children = await this.prisma.administrativeArea.findMany({
      where: { parentId: areaId, isActive: true },
      orderBy: { officialCode: 'asc' },
    });

    return children.map(serializeAreaSummary);
  }

  async getDescendantAreaIds(rootAreaId: string): Promise<string[]> {
    const visited = new Set<string>([rootAreaId]);
    let frontier: string[] = [rootAreaId];

    while (frontier.length > 0) {
      const children = await this.prisma.administrativeArea.findMany({
        where: {
          parentId: { in: frontier },
          isActive: true,
        },
        select: { id: true },
      });

      const nextFrontier: string[] = [];
      for (const child of children) {
        if (!visited.has(child.id)) {
          visited.add(child.id);
          nextFrontier.push(child.id);
        }
      }
      frontier = nextFrontier;
    }

    return Array.from(visited);
  }

  async getAreaBreadcrumbs(areaId: string): Promise<AdministrativeAreaSummaryDto[]> {
    const trail: AdministrativeAreaSummaryDto[] = [];
    const seen = new Set<string>();
    let currentId: string | null = areaId;

    while (currentId && !seen.has(currentId)) {
      seen.add(currentId);
      const node: {
        id: string;
        officialCode: string;
        nameEn: string;
        nameKm: string;
        areaType: string;
        parentId: string | null;
        isActive: boolean;
      } | null = await this.prisma.administrativeArea.findUnique({
        where: { id: currentId },
      });
      if (!node) break;
      trail.unshift(serializeAreaSummary(node));
      currentId = node.parentId;
    }

    return trail;
  }
}
