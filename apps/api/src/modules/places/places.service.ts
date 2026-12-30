import type {
  CategoryDto,
  InterestDto,
  Locale,
  PlaceDetailDto,
  PlaceSummaryDto,
  SearchSuggestionDto,
} from '@explore-cambo/contracts';
import type {
  AdminListPlacesQuery,
  CreatePlaceRequestInput,
  ListPlacesQuery,
  UpdatePlaceRequestInput,
} from '@explore-cambo/validation';
import { Prisma } from '../../generated/prisma/client.js';
import { ApiError } from '../../shared/api-error.js';
import { recordAuditLog } from '../../shared/audit.js';
import type { DbClient } from '../../shared/prisma.js';
import type { GeographyService } from '../geography/geography.service.js';
import {
  type RawVerification,
  serializeCategory,
  serializeInterest,
  serializePlaceDetail,
  serializePlaceSummary,
} from './places.presenter.js';

// PREVIEW_DRAFTS=1 also shows drafts, for local development only
const PUBLIC_PLACE_STATUSES: readonly ('verified' | 'stale' | 'draft')[] =
  process.env.PREVIEW_DRAFTS === '1' && process.env.NODE_ENV !== 'production'
    ? ['verified', 'stale', 'draft']
    : ['verified', 'stale'];
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const placeSummaryInclude = {
  area: true,
  translations: true,
  categories: { include: { category: true } },
  interests: { include: { interest: true } },
} satisfies Prisma.PlaceInclude;

const placeDetailInclude = {
  ...placeSummaryInclude,
  openingHours: {
    include: { source: true },
    orderBy: [{ weekday: 'asc' }, { opensAt: 'asc' }],
  },
  costs: {
    include: { source: true },
    orderBy: { costType: 'asc' },
  },
} satisfies Prisma.PlaceInclude;

export class PlacesService {
  constructor(
    private readonly prisma: DbClient,
    private readonly geographyService: GeographyService,
  ) {}

  private async loadVerificationsMap(placeIds: string[]): Promise<Map<string, RawVerification[]>> {
    const map = new Map<string, RawVerification[]>();
    if (placeIds.length === 0) return map;

    const records = await this.prisma.verificationRecord.findMany({
      where: {
        entityType: 'place',
        entityId: { in: placeIds },
      },
      include: { source: true },
      orderBy: { createdAt: 'desc' },
    });

    for (const record of records) {
      const list = map.get(record.entityId) ?? [];
      list.push(record);
      map.set(record.entityId, list);
    }

    return map;
  }

  private async buildWhereClause(
    query: ListPlacesQuery,
    statusFilter?: Prisma.PlaceWhereInput['status'],
  ): Promise<Prisma.PlaceWhereInput> {
    let areaCondition: Prisma.PlaceWhereInput['areaId'];
    if (query.areaId) {
      if (query.includeDescendants) {
        const ids = await this.geographyService.getDescendantAreaIds(query.areaId);
        areaCondition = { in: ids };
      } else {
        areaCondition = query.areaId;
      }
    }

    return {
      ...(statusFilter !== undefined ? { status: statusFilter } : {}),
      ...(areaCondition !== undefined ? { areaId: areaCondition } : {}),
      ...(query.bbox
        ? {
            latitude: {
              gte: new Prisma.Decimal(query.bbox.minLat),
              lte: new Prisma.Decimal(query.bbox.maxLat),
            },
            longitude: {
              gte: new Prisma.Decimal(query.bbox.minLng),
              lte: new Prisma.Decimal(query.bbox.maxLng),
            },
          }
        : {}),
      ...(query.category
        ? {
            categories: {
              some: { category: { slug: query.category } },
            },
          }
        : {}),
      ...(query.interest
        ? {
            interests: {
              some: { interest: { slug: query.interest } },
            },
          }
        : {}),
      ...(query.q
        ? {
            OR: [
              { slug: { contains: query.q } },
              {
                translations: {
                  some: {
                    OR: [
                      { name: { contains: query.q } },
                      { shortDescription: { contains: query.q } },
                    ],
                  },
                },
              },
              {
                area: {
                  OR: [{ nameEn: { contains: query.q } }, { nameKm: { contains: query.q } }],
                },
              },
            ],
          }
        : {}),
    };
  }

  async listPublicPlaces(query: ListPlacesQuery): Promise<{
    items: PlaceSummaryDto[];
    total: number;
  }> {
    const where = await this.buildWhereClause(query, { in: [...PUBLIC_PLACE_STATUSES] });
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.place.findMany({
        where,
        include: placeSummaryInclude,
        orderBy: [{ updatedAt: 'desc' }, { slug: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.place.count({ where }),
    ]);

    const verificationsMap = await this.loadVerificationsMap(rows.map((r) => r.id));
    return {
      items: rows.map((row) =>
        serializePlaceSummary(row, query.locale, verificationsMap.get(row.id) ?? []),
      ),
      total,
    };
  }

  async getPublicPlace(placeIdOrSlug: string, locale: Locale): Promise<PlaceDetailDto> {
    const isUuid = UUID_REGEX.test(placeIdOrSlug);
    const place = await this.prisma.place.findFirst({
      where: {
        ...(isUuid ? { id: placeIdOrSlug } : { slug: placeIdOrSlug.toLowerCase() }),
        status: { in: [...PUBLIC_PLACE_STATUSES] },
      },
      include: placeDetailInclude,
    });

    if (!place) {
      throw new ApiError(404, 'NOT_FOUND', 'Place not found.');
    }

    const [verificationsMap, breadcrumbs] = await Promise.all([
      this.loadVerificationsMap([place.id]),
      this.geographyService.getAreaBreadcrumbs(place.areaId),
    ]);

    return serializePlaceDetail(place, locale, verificationsMap.get(place.id) ?? [], breadcrumbs);
  }

  async listRelatedPlaces(placeIdOrSlug: string, locale: Locale): Promise<PlaceSummaryDto[]> {
    const isUuid = UUID_REGEX.test(placeIdOrSlug);
    const place = await this.prisma.place.findFirst({
      where: {
        ...(isUuid ? { id: placeIdOrSlug } : { slug: placeIdOrSlug.toLowerCase() }),
        status: { in: [...PUBLIC_PLACE_STATUSES] },
      },
      include: { categories: true },
    });

    if (!place) {
      throw new ApiError(404, 'NOT_FOUND', 'Place not found.');
    }

    const categoryIds = place.categories.map((entry) => entry.categoryId);
    const related = await this.prisma.place.findMany({
      where: {
        id: { not: place.id },
        status: { in: [...PUBLIC_PLACE_STATUSES] },
        OR: [
          { areaId: place.areaId },
          ...(categoryIds.length > 0
            ? [{ categories: { some: { categoryId: { in: categoryIds } } } }]
            : []),
        ],
      },
      include: placeSummaryInclude,
      take: 6,
      orderBy: { updatedAt: 'desc' },
    });

    const verificationsMap = await this.loadVerificationsMap(related.map((r) => r.id));
    return related.map((row) =>
      serializePlaceSummary(row, locale, verificationsMap.get(row.id) ?? []),
    );
  }

  async searchSuggestions(q: string, locale: Locale): Promise<SearchSuggestionDto[]> {
    const [areas, places] = await Promise.all([
      this.prisma.administrativeArea.findMany({
        where: {
          isActive: true,
          OR: [
            { nameEn: { contains: q } },
            { nameKm: { contains: q } },
            { officialCode: { contains: q } },
          ],
        },
        take: 4,
        orderBy: { officialCode: 'asc' },
      }),
      this.prisma.place.findMany({
        where: {
          status: { in: [...PUBLIC_PLACE_STATUSES] },
          OR: [{ slug: { contains: q } }, { translations: { some: { name: { contains: q } } } }],
        },
        include: { area: true, translations: true },
        take: 4,
      }),
    ]);

    const areaSuggestions: SearchSuggestionDto[] = areas.map((area) => ({
      type: 'area',
      id: area.id,
      officialCode: area.officialCode,
      areaType: area.areaType as SearchSuggestionDto['areaType'],
      label: locale === 'km' ? area.nameKm : area.nameEn,
      secondaryLabel: locale === 'km' ? area.nameEn : area.nameKm,
    }));

    const placeSuggestions: SearchSuggestionDto[] = places.map((place) => {
      const exact = place.translations.find((t) => t.locale === locale);
      const fallback = place.translations[0];
      return {
        type: 'place',
        id: place.id,
        slug: place.slug,
        label: exact?.name ?? fallback?.name ?? place.slug,
        secondaryLabel: locale === 'km' ? place.area.nameKm : place.area.nameEn,
      };
    });

    return [...areaSuggestions, ...placeSuggestions];
  }

  async listCategories(): Promise<CategoryDto[]> {
    const rows = await this.prisma.category.findMany({
      where: { isActive: true },
      orderBy: { nameEn: 'asc' },
    });
    return rows.map(serializeCategory);
  }

  async listInterests(): Promise<InterestDto[]> {
    const rows = await this.prisma.interest.findMany({
      orderBy: { nameEn: 'asc' },
    });
    return rows.map(serializeInterest);
  }

  // -------------------------------------------------------------------------
  // Admin methods
  // -------------------------------------------------------------------------

  async adminListPlaces(query: AdminListPlacesQuery): Promise<{
    items: PlaceSummaryDto[];
    total: number;
  }> {
    const where = await this.buildWhereClause(query, query.status);
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.place.findMany({
        where,
        include: placeSummaryInclude,
        orderBy: [{ updatedAt: 'desc' }, { slug: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.place.count({ where }),
    ]);

    const verificationsMap = await this.loadVerificationsMap(rows.map((r) => r.id));
    return {
      items: rows.map((row) =>
        serializePlaceSummary(row, query.locale, verificationsMap.get(row.id) ?? []),
      ),
      total,
    };
  }

  async adminGetPlaceById(placeId: string, locale: Locale): Promise<PlaceDetailDto> {
    const place = await this.prisma.place.findUnique({
      where: { id: placeId },
      include: placeDetailInclude,
    });

    if (!place) {
      throw new ApiError(404, 'NOT_FOUND', 'Place not found.');
    }

    const [verificationsMap, breadcrumbs] = await Promise.all([
      this.loadVerificationsMap([place.id]),
      this.geographyService.getAreaBreadcrumbs(place.areaId),
    ]);

    return serializePlaceDetail(place, locale, verificationsMap.get(place.id) ?? [], breadcrumbs);
  }

  async createPlace(
    input: CreatePlaceRequestInput,
    context: { actorId: string; requestId: string },
  ): Promise<PlaceDetailDto> {
    if (input.status === 'verified') {
      throw new ApiError(
        422,
        'UNPROCESSABLE_ENTITY',
        'Create the place as draft or pending_review first, attach a verified source record, then mark it verified.',
      );
    }

    const area = await this.prisma.administrativeArea.findUnique({
      where: { id: input.areaId },
      select: { id: true },
    });
    if (!area) {
      throw new ApiError(422, 'UNPROCESSABLE_ENTITY', 'Referenced administrative area not found.');
    }

    try {
      const createdId = await this.prisma.$transaction(async (tx) => {
        const place = await tx.place.create({
          data: {
            slug: input.slug,
            areaId: input.areaId,
            latitude:
              input.latitude !== undefined && input.latitude !== null
                ? new Prisma.Decimal(input.latitude)
                : null,
            longitude:
              input.longitude !== undefined && input.longitude !== null
                ? new Prisma.Decimal(input.longitude)
                : null,
            status: input.status,
            createdById: context.actorId,
            translations: {
              create: input.translations.map((t) => ({
                locale: t.locale,
                name: t.name,
                shortDescription: t.shortDescription ?? null,
                description: t.description ?? null,
                history: t.history ?? null,
                accessibilityNotes: t.accessibilityNotes ?? null,
              })),
            },
            ...(input.categoryIds && input.categoryIds.length > 0
              ? {
                  categories: {
                    create: [...new Set(input.categoryIds)].map((categoryId) => ({ categoryId })),
                  },
                }
              : {}),
            ...(input.interestIds && input.interestIds.length > 0
              ? {
                  interests: {
                    create: [...new Set(input.interestIds)].map((interestId) => ({ interestId })),
                  },
                }
              : {}),
            ...(input.openingHours && input.openingHours.length > 0
              ? {
                  openingHours: {
                    create: input.openingHours.map((h) => ({
                      weekday: h.weekday,
                      opensAt: h.opensAt ?? null,
                      closesAt: h.closesAt ?? null,
                      isClosed: h.isClosed,
                      validFrom: h.validFrom ? new Date(h.validFrom) : null,
                      validTo: h.validTo ? new Date(h.validTo) : null,
                      sourceId: h.sourceId ?? null,
                    })),
                  },
                }
              : {}),
            ...(input.costs && input.costs.length > 0
              ? {
                  costs: {
                    create: input.costs.map((c) => ({
                      costType: c.costType,
                      amount: new Prisma.Decimal(c.amount.toFixed(2)),
                      currency: c.currency,
                      isEstimate: c.isEstimate,
                      notes: c.notes ?? null,
                      sourceId: c.sourceId ?? null,
                    })),
                  },
                }
              : {}),
          },
          select: { id: true },
        });

        return place.id;
      });

      await recordAuditLog(this.prisma, {
        actorId: context.actorId,
        action: 'place.created',
        entityType: 'place',
        entityId: createdId,
        requestId: context.requestId,
        metadata: { slug: input.slug, status: input.status },
      });

      return this.adminGetPlaceById(createdId, 'en');
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          throw new ApiError(409, 'CONFLICT', 'A place with that slug already exists.');
        }
        if (error.code === 'P2003') {
          throw new ApiError(
            422,
            'UNPROCESSABLE_ENTITY',
            'One or more referenced category, interest, or source IDs do not exist.',
          );
        }
      }
      throw error;
    }
  }

  async updatePlace(
    placeId: string,
    input: UpdatePlaceRequestInput,
    context: { actorId: string; requestId: string },
  ): Promise<PlaceDetailDto> {
    const existing = await this.prisma.place.findUnique({
      where: { id: placeId },
      select: { id: true, status: true },
    });
    if (!existing) {
      throw new ApiError(404, 'NOT_FOUND', 'Place not found.');
    }

    if (input.status === 'verified') {
      const verifiedRecord = await this.prisma.verificationRecord.findFirst({
        where: {
          entityType: 'place',
          entityId: placeId,
          status: 'verified',
          sourceId: { not: null },
        },
        select: { id: true },
      });

      if (!verifiedRecord) {
        throw new ApiError(
          422,
          'UNPROCESSABLE_ENTITY',
          'Cannot mark a place as verified without at least one verified record linked to a source.',
        );
      }
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.place.update({
          where: { id: placeId },
          data: {
            ...(input.slug !== undefined ? { slug: input.slug } : {}),
            ...(input.areaId !== undefined ? { areaId: input.areaId } : {}),
            ...(input.latitude !== undefined
              ? {
                  latitude: input.latitude !== null ? new Prisma.Decimal(input.latitude) : null,
                }
              : {}),
            ...(input.longitude !== undefined
              ? {
                  longitude: input.longitude !== null ? new Prisma.Decimal(input.longitude) : null,
                }
              : {}),
            ...(input.status !== undefined ? { status: input.status } : {}),
          },
        });

        if (input.translations) {
          for (const t of input.translations) {
            await tx.placeTranslation.upsert({
              where: {
                placeId_locale: { placeId, locale: t.locale },
              },
              update: {
                name: t.name,
                shortDescription: t.shortDescription ?? null,
                description: t.description ?? null,
                history: t.history ?? null,
                accessibilityNotes: t.accessibilityNotes ?? null,
              },
              create: {
                placeId,
                locale: t.locale,
                name: t.name,
                shortDescription: t.shortDescription ?? null,
                description: t.description ?? null,
                history: t.history ?? null,
                accessibilityNotes: t.accessibilityNotes ?? null,
              },
            });
          }
        }

        if (input.categoryIds) {
          await tx.placeCategory.deleteMany({ where: { placeId } });
          if (input.categoryIds.length > 0) {
            await tx.placeCategory.createMany({
              data: [...new Set(input.categoryIds)].map((categoryId) => ({ placeId, categoryId })),
            });
          }
        }

        if (input.interestIds) {
          await tx.placeInterest.deleteMany({ where: { placeId } });
          if (input.interestIds.length > 0) {
            await tx.placeInterest.createMany({
              data: [...new Set(input.interestIds)].map((interestId) => ({ placeId, interestId })),
            });
          }
        }

        if (input.openingHours) {
          await tx.openingHour.deleteMany({ where: { placeId } });
          if (input.openingHours.length > 0) {
            await tx.openingHour.createMany({
              data: input.openingHours.map((h) => ({
                placeId,
                weekday: h.weekday,
                opensAt: h.opensAt ?? null,
                closesAt: h.closesAt ?? null,
                isClosed: h.isClosed,
                validFrom: h.validFrom ? new Date(h.validFrom) : null,
                validTo: h.validTo ? new Date(h.validTo) : null,
                sourceId: h.sourceId ?? null,
              })),
            });
          }
        }

        if (input.costs) {
          await tx.placeCost.deleteMany({ where: { placeId } });
          if (input.costs.length > 0) {
            await tx.placeCost.createMany({
              data: input.costs.map((c) => ({
                placeId,
                costType: c.costType,
                amount: new Prisma.Decimal(c.amount.toFixed(2)),
                currency: c.currency,
                isEstimate: c.isEstimate,
                notes: c.notes ?? null,
                sourceId: c.sourceId ?? null,
              })),
            });
          }
        }
      });

      await recordAuditLog(this.prisma, {
        actorId: context.actorId,
        action: 'place.updated',
        entityType: 'place',
        entityId: placeId,
        requestId: context.requestId,
        metadata: {
          previousStatus: existing.status,
          nextStatus: input.status ?? existing.status,
        },
      });

      return this.adminGetPlaceById(placeId, 'en');
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          throw new ApiError(409, 'CONFLICT', 'A place with that slug already exists.');
        }
        if (error.code === 'P2003') {
          throw new ApiError(
            422,
            'UNPROCESSABLE_ENTITY',
            'One or more referenced area, category, interest, or source IDs do not exist.',
          );
        }
      }
      throw error;
    }
  }
}
