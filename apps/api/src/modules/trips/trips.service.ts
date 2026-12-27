import { createHash, randomBytes } from 'node:crypto';
import type {
  Currency,
  RecommendationWarningDto,
  RouteMode,
  SharedTripViewDto,
  TripActivityDto,
  TripDayDto,
  TripDetailDto,
  TripPermission,
  TripRecalculateResultDto,
  TripShareLinkCreatedDto,
  TripShareLinkDto,
  TripStatus,
  TripSummaryDto,
  TripVisibility,
} from '@explore-cambo/contracts';
import type {
  AddTripDayRequestInput,
  CreateShareLinkRequestInput,
  CreateTripActivityRequestInput,
  CreateTripRequestInput,
  GenerateTripRequestInput,
  RegenerateTripDayRequestInput,
  ReorderTripActivitiesRequestInput,
  UpdateTripActivityRequestInput,
  UpdateTripRequestInput,
} from '@explore-cambo/validation';
import { Prisma } from '../../generated/prisma/client.js';
import { ApiError } from '../../shared/api-error.js';
import { recordAuditLog } from '../../shared/audit.js';
import type { DbClient } from '../../shared/prisma.js';
import { serializeAreaSummary } from '../geography/geography.service.js';
import {
  addDaysToIsoDate,
  buildDaySchedules,
  detectActivityOverlaps,
  rankRecommendationCandidates,
} from '../recommendations/recommendations.engine.js';
import type { RecommendationsService } from '../recommendations/recommendations.service.js';
import type { RoutingService } from '../routing/routing.service.js';

const tripDetailInclude = {
  destinations: {
    include: { area: true },
    orderBy: { sortOrder: 'asc' },
  },
  days: {
    orderBy: { dayNumber: 'asc' },
    include: {
      activities: {
        orderBy: [{ sortOrder: 'asc' }, { startAt: 'asc' }],
        include: {
          place: {
            select: {
              slug: true,
              latitude: true,
              longitude: true,
            },
          },
        },
      },
    },
  },
  members: true,
} satisfies Prisma.TripInclude;

type TripWithDetail = Prisma.TripGetPayload<{ include: typeof tripDetailInclude }>;

function serializeActivity(activity: {
  id: string;
  dayId: string;
  placeId: string | null;
  place?: {
    slug: string;
    latitude: Prisma.Decimal | null;
    longitude: Prisma.Decimal | null;
  } | null;
  titleSnapshot: string;
  sortOrder: number;
  startAt: Date | null;
  endAt: Date | null;
  durationMinutes: number | null;
  notes: string | null;
  isLocked: boolean;
  isUserEdited: boolean;
  estimatedCost: Prisma.Decimal | null;
  currency: string | null;
  version: number;
}): TripActivityDto {
  return {
    id: activity.id,
    dayId: activity.dayId,
    placeId: activity.placeId,
    placeSlug: activity.place?.slug ?? null,
    latitude:
      activity.place?.latitude !== null && activity.place?.latitude !== undefined
        ? Number(activity.place.latitude)
        : null,
    longitude:
      activity.place?.longitude !== null && activity.place?.longitude !== undefined
        ? Number(activity.place.longitude)
        : null,
    titleSnapshot: activity.titleSnapshot,
    sortOrder: activity.sortOrder,
    startAt: activity.startAt?.toISOString() ?? null,
    endAt: activity.endAt?.toISOString() ?? null,
    durationMinutes: activity.durationMinutes,
    notes: activity.notes,
    isLocked: activity.isLocked,
    isUserEdited: activity.isUserEdited,
    estimatedCost: activity.estimatedCost ? activity.estimatedCost.toFixed(2) : null,
    currency: activity.currency ? (activity.currency as Currency) : null,
    version: activity.version,
  };
}

function serializeDay(day: TripWithDetail['days'][number]): TripDayDto {
  return {
    id: day.id,
    tripId: day.tripId,
    dayNumber: day.dayNumber,
    date: day.date ? day.date.toISOString().slice(0, 10) : null,
    notes: day.notes,
    activities: day.activities.map(serializeActivity),
  };
}

function serializeTripDetail(trip: TripWithDetail, permission: TripPermission): TripDetailDto {
  const overlapWarnings = detectActivityOverlaps(trip.days);

  return {
    id: trip.id,
    ownerId: trip.ownerId,
    title: trip.title,
    startDate: trip.startDate ? trip.startDate.toISOString().slice(0, 10) : null,
    timezone: trip.timezone,
    status: trip.status as TripStatus,
    visibility: trip.visibility as TripVisibility,
    version: trip.version,
    dayCount: trip.days.length,
    permission,
    createdAt: trip.createdAt.toISOString(),
    updatedAt: trip.updatedAt.toISOString(),
    destinations: trip.destinations.map((dest) => ({
      areaId: dest.areaId,
      sortOrder: dest.sortOrder,
      area: serializeAreaSummary(dest.area),
    })),
    days: trip.days.map(serializeDay),
    warnings: overlapWarnings,
  };
}

export class TripsService {
  constructor(
    private readonly prisma: DbClient,
    private readonly recommendationsService: RecommendationsService,
    private readonly routingService: RoutingService,
    private readonly routingAvailable = false,
  ) {}

  private resolvePermission(
    trip: { ownerId: string; members: Array<{ userId: string; permission: string }> },
    userId: string,
  ): TripPermission | null {
    if (trip.ownerId === userId) return 'edit';
    const membership = trip.members.find((m) => m.userId === userId);
    return membership ? (membership.permission as TripPermission) : null;
  }

  private async loadAuthorizedTrip(
    tripId: string,
    userId: string,
    required: TripPermission,
  ): Promise<{ trip: TripWithDetail; permission: TripPermission }> {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: tripDetailInclude,
    });

    if (!trip) {
      throw new ApiError(404, 'NOT_FOUND', 'Trip not found.');
    }

    const permission = this.resolvePermission(trip, userId);
    if (!permission) {
      // Return 404 for non-members to avoid leaking existence of private trips.
      throw new ApiError(404, 'NOT_FOUND', 'Trip not found.');
    }

    if (required === 'edit' && permission !== 'edit') {
      throw new ApiError(403, 'FORBIDDEN', 'You have view-only access to this trip.');
    }

    return { trip, permission };
  }

  private async bumpTripVersionOrConflict(
    tx: Prisma.TransactionClient,
    tripId: string,
    expectedVersion: number,
  ): Promise<void> {
    const updated = await tx.trip.updateMany({
      where: { id: tripId, version: expectedVersion },
      data: { version: { increment: 1 } },
    });

    if (updated.count === 0) {
      const current = await tx.trip.findUnique({
        where: { id: tripId },
        select: { version: true },
      });
      throw new ApiError(
        409,
        'CONFLICT',
        'This trip was modified elsewhere. Refresh and retry your change.',
        current
          ? [
              {
                field: 'version',
                message: `Current trip version is ${current.version}.`,
                code: String(current.version),
              },
            ]
          : [],
      );
    }
  }

  async listUserTrips(userId: string): Promise<TripSummaryDto[]> {
    const rows = await this.prisma.trip.findMany({
      where: {
        OR: [{ ownerId: userId }, { members: { some: { userId } } }],
      },
      include: {
        members: { where: { userId } },
        _count: { select: { days: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return rows.map((trip) => ({
      id: trip.id,
      ownerId: trip.ownerId,
      title: trip.title,
      startDate: trip.startDate ? trip.startDate.toISOString().slice(0, 10) : null,
      timezone: trip.timezone,
      status: trip.status as TripStatus,
      visibility: trip.visibility as TripVisibility,
      version: trip.version,
      dayCount: trip._count.days,
      permission: this.resolvePermission(trip, userId) ?? 'view',
      createdAt: trip.createdAt.toISOString(),
      updatedAt: trip.updatedAt.toISOString(),
    }));
  }

  async getTripDetail(tripId: string, userId: string): Promise<TripDetailDto> {
    const { trip, permission } = await this.loadAuthorizedTrip(tripId, userId, 'view');
    return serializeTripDetail(trip, permission);
  }

  async createTrip(
    userId: string,
    input: CreateTripRequestInput,
    requestId: string,
  ): Promise<TripDetailDto> {
    const uniqueAreaIds = [...new Set(input.destinationAreaIds)];
    if (uniqueAreaIds.length > 0) {
      const existingCount = await this.prisma.administrativeArea.count({
        where: { id: { in: uniqueAreaIds } },
      });
      if (existingCount !== uniqueAreaIds.length) {
        throw new ApiError(
          422,
          'UNPROCESSABLE_ENTITY',
          'One or more destination areas do not exist.',
        );
      }
    }

    const tripId = await this.prisma.$transaction(async (tx) => {
      const created = await tx.trip.create({
        data: {
          ownerId: userId,
          title: input.title,
          startDate: input.startDate ? new Date(`${input.startDate}T00:00:00.000Z`) : null,
          timezone: input.timezone,
          status: 'draft',
          visibility: input.visibility,
          version: 1,
          destinations:
            uniqueAreaIds.length > 0
              ? {
                  create: uniqueAreaIds.map((areaId, index) => ({
                    areaId,
                    sortOrder: index,
                  })),
                }
              : undefined,
          days: {
            create: Array.from({ length: input.durationDays }, (_, idx) => ({
              dayNumber: idx + 1,
              date: input.startDate
                ? new Date(`${addDaysToIsoDate(input.startDate, idx)}T00:00:00.000Z`)
                : null,
            })),
          },
        },
        select: { id: true },
      });

      return created.id;
    });

    await recordAuditLog(this.prisma, {
      actorId: userId,
      action: 'trip.created',
      entityType: 'trip',
      entityId: tripId,
      requestId,
      metadata: { durationDays: input.durationDays },
    });

    return this.getTripDetail(tripId, userId);
  }

  async generateTrip(
    userId: string,
    input: GenerateTripRequestInput,
    requestId: string,
  ): Promise<{ trip: TripDetailDto; warnings: RecommendationWarningDto[] }> {
    const uniqueAreaIds = [...new Set(input.areaIds)];
    const areaRows = await this.prisma.administrativeArea.findMany({
      where: { id: { in: uniqueAreaIds } },
      select: { id: true, nameEn: true, nameKm: true },
    });
    if (areaRows.length !== uniqueAreaIds.length) {
      throw new ApiError(
        422,
        'UNPROCESSABLE_ENTITY',
        'One or more destination areas do not exist.',
      );
    }

    const rec = await this.recommendationsService.recommend({
      ...input,
      limit: Math.max(input.limit, input.durationDays * 4),
    });

    const schedule = buildDaySchedules({
      candidates: rec.candidates,
      candidateMetaById: rec.candidateMetaById,
      durationDays: input.durationDays,
      startDate: input.startDate,
      pace: input.pace,
      routingAvailable: this.routingAvailable,
    });

    const defaultTitle =
      input.title ??
      `${areaRows.map((a) => (input.locale === 'km' ? a.nameKm : a.nameEn)).join(' & ')} (${input.durationDays}d)`;

    const tripId = await this.prisma.$transaction(async (tx) => {
      const created = await tx.trip.create({
        data: {
          ownerId: userId,
          title: defaultTitle.slice(0, 180),
          startDate: input.startDate ? new Date(`${input.startDate}T00:00:00.000Z`) : null,
          timezone: input.timezone,
          status: 'draft',
          visibility: 'private',
          version: 1,
          destinations: {
            create: uniqueAreaIds.map((areaId, index) => ({
              areaId,
              sortOrder: index,
            })),
          },
        },
        select: { id: true },
      });

      for (const day of schedule.days) {
        await tx.tripDay.create({
          data: {
            tripId: created.id,
            dayNumber: day.dayNumber,
            date: day.date ? new Date(`${day.date}T00:00:00.000Z`) : null,
            activities: {
              create: day.activities.map((a) => ({
                placeId: a.placeId,
                titleSnapshot: a.titleSnapshot,
                sortOrder: a.sortOrder,
                startAt: a.startAt ? new Date(a.startAt) : null,
                endAt: a.endAt ? new Date(a.endAt) : null,
                durationMinutes: a.durationMinutes,
                notes: a.notes,
                isLocked: false,
                isUserEdited: false,
                estimatedCost: a.estimatedCost ? new Prisma.Decimal(a.estimatedCost) : null,
                currency: a.currency,
                version: 1,
              })),
            },
          },
        });
      }

      return created.id;
    });

    await recordAuditLog(this.prisma, {
      actorId: userId,
      action: 'trip.generated',
      entityType: 'trip',
      entityId: tripId,
      requestId,
      metadata: { durationDays: input.durationDays, pace: input.pace },
    });

    const trip = await this.getTripDetail(tripId, userId);
    const warnings = [...rec.warnings, ...schedule.warnings];
    return { trip: { ...trip, warnings }, warnings };
  }

  async updateTrip(
    tripId: string,
    userId: string,
    input: UpdateTripRequestInput,
  ): Promise<TripDetailDto> {
    await this.loadAuthorizedTrip(tripId, userId, 'edit');

    await this.prisma.$transaction(async (tx) => {
      await this.bumpTripVersionOrConflict(tx, tripId, input.expectedVersion);
      await tx.trip.update({
        where: { id: tripId },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.startDate !== undefined
            ? {
                startDate: input.startDate ? new Date(`${input.startDate}T00:00:00.000Z`) : null,
              }
            : {}),
          ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
        },
      });
    });

    return this.getTripDetail(tripId, userId);
  }

  async deleteTrip(tripId: string, userId: string, requestId: string): Promise<void> {
    const { trip } = await this.loadAuthorizedTrip(tripId, userId, 'view');
    if (trip.ownerId !== userId) {
      throw new ApiError(403, 'FORBIDDEN', 'Only the trip owner can delete this trip.');
    }

    await this.prisma.trip.delete({ where: { id: tripId } });
    await recordAuditLog(this.prisma, {
      actorId: userId,
      action: 'trip.deleted',
      entityType: 'trip',
      entityId: tripId,
      requestId,
    });
  }

  async addDay(
    tripId: string,
    userId: string,
    input: AddTripDayRequestInput,
  ): Promise<TripDetailDto> {
    const { trip } = await this.loadAuthorizedTrip(tripId, userId, 'edit');
    const nextDayNumber = trip.days.reduce((max, day) => Math.max(max, day.dayNumber), 0) + 1;

    await this.prisma.$transaction(async (tx) => {
      await this.bumpTripVersionOrConflict(tx, tripId, input.expectedVersion);
      await tx.tripDay.create({
        data: {
          tripId,
          dayNumber: nextDayNumber,
          date: input.date ? new Date(`${input.date}T00:00:00.000Z`) : null,
          notes: input.notes ?? null,
        },
      });
    });

    return this.getTripDetail(tripId, userId);
  }

  async addActivity(
    tripId: string,
    userId: string,
    input: CreateTripActivityRequestInput,
  ): Promise<TripDetailDto> {
    const { trip } = await this.loadAuthorizedTrip(tripId, userId, 'edit');
    const targetDay = trip.days.find((d) => d.id === input.dayId);
    if (!targetDay) {
      throw new ApiError(404, 'NOT_FOUND', 'Trip day not found.');
    }

    const nextSortOrder =
      input.sortOrder ??
      targetDay.activities.reduce((max, a) => Math.max(max, a.sortOrder), -1) + 1;

    await this.prisma.$transaction(async (tx) => {
      await this.bumpTripVersionOrConflict(tx, tripId, input.expectedVersion);
      await tx.tripActivity.create({
        data: {
          dayId: input.dayId,
          placeId: input.placeId ?? null,
          titleSnapshot: input.titleSnapshot,
          sortOrder: nextSortOrder,
          startAt: input.startAt ? new Date(input.startAt) : null,
          endAt: input.endAt ? new Date(input.endAt) : null,
          durationMinutes: input.durationMinutes ?? null,
          notes: input.notes ?? null,
          isLocked: input.isLocked,
          isUserEdited: true,
          estimatedCost:
            input.estimatedCost !== undefined && input.estimatedCost !== null
              ? new Prisma.Decimal(input.estimatedCost.toFixed(2))
              : null,
          currency: input.currency ?? null,
          version: 1,
        },
      });
    });

    return this.getTripDetail(tripId, userId);
  }

  async updateActivity(
    tripId: string,
    userId: string,
    activityId: string,
    input: UpdateTripActivityRequestInput,
  ): Promise<TripDetailDto> {
    const { trip } = await this.loadAuthorizedTrip(tripId, userId, 'edit');
    const existingActivity = trip.days
      .flatMap((d) => d.activities)
      .find((a) => a.id === activityId);

    if (!existingActivity) {
      throw new ApiError(404, 'NOT_FOUND', 'Trip activity not found.');
    }

    if (input.dayId && !trip.days.some((d) => d.id === input.dayId)) {
      throw new ApiError(404, 'NOT_FOUND', 'Target trip day not found.');
    }

    await this.prisma.$transaction(async (tx) => {
      await this.bumpTripVersionOrConflict(tx, tripId, input.expectedVersion);
      await tx.tripActivity.update({
        where: { id: activityId },
        data: {
          ...(input.dayId !== undefined ? { dayId: input.dayId } : {}),
          ...(input.placeId !== undefined ? { placeId: input.placeId } : {}),
          ...(input.titleSnapshot !== undefined ? { titleSnapshot: input.titleSnapshot } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
          ...(input.startAt !== undefined
            ? { startAt: input.startAt ? new Date(input.startAt) : null }
            : {}),
          ...(input.endAt !== undefined
            ? { endAt: input.endAt ? new Date(input.endAt) : null }
            : {}),
          ...(input.durationMinutes !== undefined
            ? { durationMinutes: input.durationMinutes }
            : {}),
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
          ...(input.isLocked !== undefined ? { isLocked: input.isLocked } : {}),
          ...(input.estimatedCost !== undefined
            ? {
                estimatedCost:
                  input.estimatedCost !== null
                    ? new Prisma.Decimal(input.estimatedCost.toFixed(2))
                    : null,
              }
            : {}),
          ...(input.currency !== undefined ? { currency: input.currency } : {}),
          isUserEdited: true,
          version: { increment: 1 },
        },
      });
    });

    return this.getTripDetail(tripId, userId);
  }

  async deleteActivity(
    tripId: string,
    userId: string,
    activityId: string,
    expectedVersion: number,
  ): Promise<TripDetailDto> {
    const { trip } = await this.loadAuthorizedTrip(tripId, userId, 'edit');
    const exists = trip.days.some((d) => d.activities.some((a) => a.id === activityId));
    if (!exists) {
      throw new ApiError(404, 'NOT_FOUND', 'Trip activity not found.');
    }

    await this.prisma.$transaction(async (tx) => {
      await this.bumpTripVersionOrConflict(tx, tripId, expectedVersion);
      await tx.tripActivity.delete({ where: { id: activityId } });
    });

    return this.getTripDetail(tripId, userId);
  }

  async reorderActivities(
    tripId: string,
    userId: string,
    input: ReorderTripActivitiesRequestInput,
  ): Promise<TripDetailDto> {
    const { trip } = await this.loadAuthorizedTrip(tripId, userId, 'edit');
    const validDayIds = new Set(trip.days.map((d) => d.id));
    const validActivityIds = new Set(trip.days.flatMap((d) => d.activities.map((a) => a.id)));
    const seenActivityIds = new Set<string>();

    for (const dayEntry of input.days) {
      if (!validDayIds.has(dayEntry.dayId)) {
        throw new ApiError(422, 'UNPROCESSABLE_ENTITY', 'Reorder references an invalid dayId.');
      }
      for (const activityId of dayEntry.activityIds) {
        if (!validActivityIds.has(activityId)) {
          throw new ApiError(
            422,
            'UNPROCESSABLE_ENTITY',
            'Reorder references an activity that does not belong to this trip.',
          );
        }
        if (seenActivityIds.has(activityId)) {
          throw new ApiError(
            422,
            'UNPROCESSABLE_ENTITY',
            'Each activityId may appear only once in a reorder payload.',
          );
        }
        seenActivityIds.add(activityId);
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await this.bumpTripVersionOrConflict(tx, tripId, input.expectedVersion);
      for (const dayEntry of input.days) {
        for (let idx = 0; idx < dayEntry.activityIds.length; idx += 1) {
          await tx.tripActivity.update({
            where: { id: dayEntry.activityIds[idx]! },
            data: {
              dayId: dayEntry.dayId,
              sortOrder: idx,
              isUserEdited: true,
              version: { increment: 1 },
            },
          });
        }
      }
    });

    return this.getTripDetail(tripId, userId);
  }

  async regenerateDay(
    tripId: string,
    userId: string,
    dayId: string,
    input: RegenerateTripDayRequestInput,
  ): Promise<{ trip: TripDetailDto; warnings: RecommendationWarningDto[] }> {
    const { trip } = await this.loadAuthorizedTrip(tripId, userId, 'edit');
    const targetDay = trip.days.find((d) => d.id === dayId);
    if (!targetDay) {
      throw new ApiError(404, 'NOT_FOUND', 'Trip day not found.');
    }

    const protectedActivities = input.overrideProtected
      ? []
      : targetDay.activities.filter((a) => a.isLocked || a.isUserEdited);
    const replaceableActivities = input.overrideProtected
      ? targetDay.activities
      : targetDay.activities.filter((a) => !a.isLocked && !a.isUserEdited);

    const otherDayPlaceIds = trip.days
      .filter((d) => d.id !== dayId)
      .flatMap((d) => d.activities.map((a) => a.placeId))
      .filter((id): id is string => id !== null);
    const protectedPlaceIds = protectedActivities
      .map((a) => a.placeId)
      .filter((id): id is string => id !== null);
    const excludePlaceIds = new Set([...otherDayPlaceIds, ...protectedPlaceIds]);

    const destinationAreaIds = trip.destinations.map((d) => d.areaId);
    const candidatesRaw =
      destinationAreaIds.length > 0
        ? await this.recommendationsService.loadCandidatePlaces(
            destinationAreaIds,
            true,
            input.locale,
          )
        : [];
    const candidateMetaById = new Map(candidatesRaw.map((c) => [c.id, c]));

    const ranked = rankRecommendationCandidates(candidatesRaw, {
      requestedAreaIds: destinationAreaIds,
      interestSlugs: input.interestSlugs ?? [],
      travelerCount: 1,
      durationDays: 1,
      pace: input.pace,
      locale: input.locale,
    });

    const schedule = buildDaySchedules({
      candidates: ranked.candidates,
      candidateMetaById,
      durationDays: 1,
      startDate: targetDay.date ? targetDay.date.toISOString().slice(0, 10) : undefined,
      pace: input.pace,
      routingAvailable: this.routingAvailable,
      excludePlaceIds,
      startingSortOrder: protectedActivities.length,
      dayNumberOffset: targetDay.dayNumber - 1,
    });

    const newSlots = schedule.days[0]?.activities ?? [];
    const warnings: RecommendationWarningDto[] = [...schedule.warnings];
    if (protectedActivities.length > 0) {
      warnings.unshift({
        code: 'PROTECTED_ACTIVITIES_PRESERVED',
        dayNumber: targetDay.dayNumber,
        message: `Preserved ${protectedActivities.length} locked or manually edited activity(ies) on day ${targetDay.dayNumber}.`,
      });
    }

    await this.prisma.$transaction(async (tx) => {
      await this.bumpTripVersionOrConflict(tx, tripId, input.expectedVersion);

      if (replaceableActivities.length > 0) {
        await tx.tripActivity.deleteMany({
          where: { id: { in: replaceableActivities.map((a) => a.id) } },
        });
      }

      if (newSlots.length > 0) {
        await tx.tripActivity.createMany({
          data: newSlots.map((slot) => ({
            dayId,
            placeId: slot.placeId,
            titleSnapshot: slot.titleSnapshot,
            sortOrder: slot.sortOrder,
            startAt: slot.startAt ? new Date(slot.startAt) : null,
            endAt: slot.endAt ? new Date(slot.endAt) : null,
            durationMinutes: slot.durationMinutes,
            notes: slot.notes,
            isLocked: false,
            isUserEdited: false,
            estimatedCost: slot.estimatedCost ? new Prisma.Decimal(slot.estimatedCost) : null,
            currency: slot.currency,
            version: 1,
          })),
        });
      }
    });

    const updatedTrip = await this.getTripDetail(tripId, userId);
    return {
      trip: { ...updatedTrip, warnings: [...updatedTrip.warnings, ...warnings] },
      warnings,
    };
  }

  async recalculateTrip(
    tripId: string,
    userId: string,
    mode: RouteMode = 'unknown',
  ): Promise<TripRecalculateResultDto> {
    const { trip, permission } = await this.loadAuthorizedTrip(tripId, userId, 'view');
    const warnings: RecommendationWarningDto[] = detectActivityOverlaps(trip.days);

    // Sum estimated activity costs per explicit currency (no silent conversion).
    const totals = new Map<Currency, number>();
    let unpricedActivityCount = 0;
    const placeIds = new Set<string>();

    for (const day of trip.days) {
      for (const act of day.activities) {
        if (act.placeId) placeIds.add(act.placeId);
        if (act.estimatedCost !== null && act.currency) {
          const cur = act.currency as Currency;
          totals.set(cur, (totals.get(cur) ?? 0) + Number(act.estimatedCost));
        } else {
          unpricedActivityCount += 1;
        }
      }
    }

    const places =
      placeIds.size > 0
        ? await this.prisma.place.findMany({
            where: { id: { in: [...placeIds] } },
            select: { id: true, latitude: true, longitude: true },
          })
        : [];
    const coordByPlaceId = new Map(
      places.map((p) => [
        p.id,
        p.latitude !== null && p.longitude !== null
          ? { latitude: p.latitude.toNumber(), longitude: p.longitude.toNumber() }
          : null,
      ]),
    );

    const routeEstimates: TripRecalculateResultDto['routeEstimates'] = [];
    for (const day of trip.days) {
      for (let i = 1; i < day.activities.length; i += 1) {
        const prev = day.activities[i - 1]!;
        const curr = day.activities[i]!;
        const origin = prev.placeId ? coordByPlaceId.get(prev.placeId) : null;
        const destination = curr.placeId ? coordByPlaceId.get(curr.placeId) : null;
        if (origin && destination) {
          const estimate = await this.routingService.estimate(origin, destination, mode);
          routeEstimates.push({
            dayNumber: day.dayNumber,
            fromActivityId: prev.id,
            toActivityId: curr.id,
            estimate,
          });
          if (estimate.status === 'unavailable') {
            warnings.push({
              code: 'UNCONFIRMED_TRAVEL_TIME',
              dayNumber: day.dayNumber,
              message: `Travel time from "${prev.titleSnapshot}" to "${curr.titleSnapshot}" is not confirmed.`,
            });
          }
        }
      }
    }

    const serializedTrip = serializeTripDetail(trip, permission);
    return {
      trip: { ...serializedTrip, warnings },
      warnings,
      totalsByCurrency: Array.from(totals.entries()).map(([currency, amount]) => ({
        currency,
        estimatedTotal: amount.toFixed(2),
      })),
      unpricedActivityCount,
      routeEstimates,
    };
  }

  async duplicateTrip(tripId: string, userId: string, requestId: string): Promise<TripDetailDto> {
    const { trip } = await this.loadAuthorizedTrip(tripId, userId, 'view');

    const expenseRows = await this.prisma.tripExpense.findMany({
      where: { tripId: trip.id },
      orderBy: { createdAt: 'asc' },
    });

    const newTripId = await this.prisma.$transaction(async (tx) => {
      const created = await tx.trip.create({
        data: {
          ownerId: userId,
          title: `${trip.title} (Copy)`.slice(0, 180),
          startDate: trip.startDate,
          timezone: trip.timezone,
          status: 'draft',
          visibility: 'private',
          version: 1,
          destinations: {
            create: trip.destinations.map((dest) => ({
              areaId: dest.areaId,
              sortOrder: dest.sortOrder,
            })),
          },
        },
        select: { id: true },
      });

      const dayIdMap = new Map<string, string>();
      const activityIdMap = new Map<string, string>();

      for (const day of trip.days) {
        const createdDay = await tx.tripDay.create({
          data: {
            tripId: created.id,
            dayNumber: day.dayNumber,
            date: day.date,
            notes: day.notes,
          },
          select: { id: true },
        });
        dayIdMap.set(day.id, createdDay.id);

        for (const activity of day.activities) {
          const createdActivity = await tx.tripActivity.create({
            data: {
              dayId: createdDay.id,
              placeId: activity.placeId,
              titleSnapshot: activity.titleSnapshot,
              sortOrder: activity.sortOrder,
              startAt: activity.startAt,
              endAt: activity.endAt,
              durationMinutes: activity.durationMinutes,
              notes: activity.notes,
              isLocked: activity.isLocked,
              isUserEdited: activity.isUserEdited,
              estimatedCost: activity.estimatedCost,
              currency: activity.currency,
              version: 1,
            },
            select: { id: true },
          });
          activityIdMap.set(activity.id, createdActivity.id);
        }
      }

      if (expenseRows.length > 0) {
        await tx.tripExpense.createMany({
          data: expenseRows.map((expense) => ({
            tripId: created.id,
            dayId: expense.dayId ? (dayIdMap.get(expense.dayId) ?? null) : null,
            activityId: expense.activityId ? (activityIdMap.get(expense.activityId) ?? null) : null,
            category: expense.category,
            description: expense.description,
            amount: expense.amount,
            currency: expense.currency,
            payerUserId: userId,
            splitType: expense.splitType,
            status: expense.status,
          })),
        });
      }

      return created.id;
    });

    await recordAuditLog(this.prisma, {
      actorId: userId,
      action: 'trip.duplicated',
      entityType: 'trip',
      entityId: newTripId,
      requestId,
      metadata: { sourceTripId: trip.id },
    });

    return this.getTripDetail(newTripId, userId);
  }

  async listShareLinks(tripId: string, userId: string): Promise<TripShareLinkDto[]> {
    await this.loadAuthorizedTrip(tripId, userId, 'edit');
    const rows = await this.prisma.tripShareLink.findMany({
      where: { tripId },
      orderBy: { createdAt: 'desc' },
    });

    return rows.map((row) => ({
      id: row.id,
      tripId: row.tripId,
      permission: row.permission as TripPermission,
      expiresAt: row.expiresAt?.toISOString() ?? null,
      revokedAt: row.revokedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async createShareLink(
    tripId: string,
    userId: string,
    input: CreateShareLinkRequestInput,
    requestId: string,
  ): Promise<TripShareLinkCreatedDto> {
    const { trip } = await this.loadAuthorizedTrip(tripId, userId, 'edit');
    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(rawToken, 'utf8').digest('hex');
    const expiresAt = input.expiresInDays
      ? new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000)
      : null;

    const created = await this.prisma.$transaction(async (tx) => {
      const link = await tx.tripShareLink.create({
        data: {
          tripId: trip.id,
          tokenHash,
          permission: 'view',
          expiresAt,
        },
      });
      await tx.trip.update({
        where: { id: trip.id },
        data: { visibility: trip.visibility === 'private' ? 'shared_link' : trip.visibility },
      });
      return link;
    });

    await recordAuditLog(this.prisma, {
      actorId: userId,
      action: 'trip.share_link_created',
      entityType: 'trip_share_link',
      entityId: created.id,
      requestId,
      metadata: { tripId: trip.id },
    });

    return {
      id: created.id,
      tripId: created.tripId,
      permission: created.permission as TripPermission,
      expiresAt: created.expiresAt?.toISOString() ?? null,
      revokedAt: created.revokedAt?.toISOString() ?? null,
      createdAt: created.createdAt.toISOString(),
      token: rawToken,
    };
  }

  async revokeShareLink(
    tripId: string,
    userId: string,
    shareId: string,
    requestId: string,
  ): Promise<void> {
    await this.loadAuthorizedTrip(tripId, userId, 'edit');
    const link = await this.prisma.tripShareLink.findFirst({
      where: { id: shareId, tripId },
      select: { id: true, revokedAt: true },
    });
    if (!link) {
      throw new ApiError(404, 'NOT_FOUND', 'Share link not found.');
    }
    if (!link.revokedAt) {
      await this.prisma.tripShareLink.update({
        where: { id: link.id },
        data: { revokedAt: new Date() },
      });
      await recordAuditLog(this.prisma, {
        actorId: userId,
        action: 'trip.share_link_revoked',
        entityType: 'trip_share_link',
        entityId: link.id,
        requestId,
        metadata: { tripId },
      });
    }
  }

  async getSharedTripByToken(rawToken: string): Promise<SharedTripViewDto> {
    if (!rawToken || rawToken.length < 20 || rawToken.length > 256) {
      throw new ApiError(404, 'NOT_FOUND', 'Shared trip link is invalid or has expired.');
    }
    const tokenHash = createHash('sha256').update(rawToken, 'utf8').digest('hex');
    const link = await this.prisma.tripShareLink.findUnique({
      where: { tokenHash },
      include: {
        trip: {
          include: tripDetailInclude,
        },
      },
    });

    if (!link || link.revokedAt !== null || (link.expiresAt && link.expiresAt <= new Date())) {
      throw new ApiError(404, 'NOT_FOUND', 'Shared trip link is invalid or has expired.');
    }

    const trip = link.trip;
    return {
      title: trip.title,
      startDate: trip.startDate ? trip.startDate.toISOString().slice(0, 10) : null,
      timezone: trip.timezone,
      status: trip.status as TripStatus,
      destinations: trip.destinations.map((dest) => ({
        areaId: dest.areaId,
        sortOrder: dest.sortOrder,
        area: serializeAreaSummary(dest.area),
      })),
      days: trip.days.map(serializeDay),
      warnings: detectActivityOverlaps(trip.days),
      permission: link.permission as TripPermission,
      expiresAt: link.expiresAt?.toISOString() ?? null,
    };
  }
}
