import { randomUUID } from 'node:crypto';
import type {
  AreaType,
  FavoritePlaceDto,
  Locale,
  ModerationStatus,
  PlaceSubmissionDto,
  ReportDto,
  ReportStatus,
  ReviewDto,
  StoryDetailDto,
  StorySummaryDto,
} from '@explore-cambo/contracts';
import type {
  CreatePlaceSubmissionRequestInput,
  CreateReportRequestInput,
  CreateReviewRequestInput,
  CreateStoryRequestInput,
  ListStoriesQuery,
  ModerationDecisionRequestInput,
  ModerationQueueQuery,
  ReportDecisionRequestInput,
  ReportQueueQuery,
} from '@explore-cambo/validation';
import { Prisma } from '../../generated/prisma/client.js';
import { ApiError } from '../../shared/api-error.js';
import { recordAuditLog } from '../../shared/audit.js';
import type { DbClient } from '../../shared/prisma.js';
import { resolveTranslation, summarizeVerification } from '../places/places.presenter.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function slugifyTitle(title: string): string {
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  const suffix = randomUUID().slice(0, 8);
  return ascii.length >= 2 ? `${ascii}-${suffix}` : `story-${suffix}`;
}

function serializeReview(row: {
  id: string;
  placeId: string;
  userId: string;
  rating: number;
  body: string | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  user: { displayName: string };
  place?: { slug: string };
}): ReviewDto {
  return {
    id: row.id,
    placeId: row.placeId,
    ...(row.place ? { placeSlug: row.place.slug } : {}),
    userId: row.userId,
    authorName: row.user.displayName,
    rating: row.rating,
    body: row.body,
    status: row.status as ModerationStatus,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function serializeStorySummary(row: {
  id: string;
  slug: string;
  locale: string;
  authorId: string;
  title: string;
  summary: string | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  author: { displayName: string };
}): StorySummaryDto {
  return {
    id: row.id,
    slug: row.slug,
    locale: row.locale as Locale,
    authorId: row.authorId,
    authorName: row.author.displayName,
    title: row.title,
    summary: row.summary,
    status: row.status as ModerationStatus,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function serializeStoryDetail(row: {
  id: string;
  slug: string;
  locale: string;
  authorId: string;
  title: string;
  summary: string | null;
  body: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  author: { displayName: string };
}): StoryDetailDto {
  return {
    ...serializeStorySummary(row),
    body: row.body,
  };
}

function serializeSubmission(row: {
  id: string;
  submitterId: string;
  placeId: string | null;
  payload: Prisma.JsonValue;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  submitter: { displayName: string };
}): PlaceSubmissionDto {
  const payloadObj =
    row.payload && typeof row.payload === 'object' && !Array.isArray(row.payload)
      ? (row.payload as Record<string, unknown>)
      : {};
  return {
    id: row.id,
    submitterId: row.submitterId,
    submitterName: row.submitter.displayName,
    placeId: row.placeId,
    payload: payloadObj,
    status: row.status as ModerationStatus,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function serializeReport(row: {
  id: string;
  reporterId: string | null;
  entityType: string;
  entityId: string;
  reason: string;
  details: string | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}): ReportDto {
  return {
    id: row.id,
    reporterId: row.reporterId,
    entityType: row.entityType,
    entityId: row.entityId,
    reason: row.reason,
    details: row.details,
    status: row.status as ReportStatus,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export class CommunityService {
  constructor(private readonly prisma: DbClient) {}

  private async resolvePublicPlaceId(placeIdOrSlug: string): Promise<string> {
    const isUuid = UUID_REGEX.test(placeIdOrSlug);
    const place = await this.prisma.place.findFirst({
      where: {
        ...(isUuid ? { id: placeIdOrSlug } : { slug: placeIdOrSlug.toLowerCase() }),
        status: { in: ['verified', 'stale'] },
      },
      select: { id: true },
    });
    if (!place) {
      throw new ApiError(404, 'NOT_FOUND', 'Place not found.');
    }
    return place.id;
  }

  // -------------------------------------------------------------------------
  // Favorites
  // -------------------------------------------------------------------------

  async listFavorites(userId: string, locale: Locale): Promise<FavoritePlaceDto[]> {
    const rows = await this.prisma.favorite.findMany({
      where: { userId },
      include: {
        place: {
          include: {
            area: true,
            translations: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const placeIds = rows.map((r) => r.placeId);
    const verifications =
      placeIds.length > 0
        ? await this.prisma.verificationRecord.findMany({
            where: { entityType: 'place', entityId: { in: placeIds } },
            include: { source: true },
          })
        : [];
    const byPlace = new Map<string, typeof verifications>();
    for (const v of verifications) {
      const list = byPlace.get(v.entityId) ?? [];
      list.push(v);
      byPlace.set(v.entityId, list);
    }

    return rows.map((row) => {
      const resolved = resolveTranslation(row.place.translations, locale);
      const verification = summarizeVerification(row.place.status, byPlace.get(row.placeId) ?? []);
      return {
        placeId: row.placeId,
        slug: row.place.slug,
        name: resolved.translation?.name ?? row.place.slug,
        areaName: locale === 'km' ? row.place.area.nameKm : row.place.area.nameEn,
        areaType: row.place.area.areaType as AreaType,
        verificationStatus: verification.status,
        createdAt: row.createdAt.toISOString(),
      };
    });
  }

  async addFavorite(
    userId: string,
    placeIdOrSlug: string,
  ): Promise<{ placeId: string; saved: true }> {
    const placeId = await this.resolvePublicPlaceId(placeIdOrSlug);
    await this.prisma.favorite.upsert({
      where: { userId_placeId: { userId, placeId } },
      update: {},
      create: { userId, placeId },
    });
    return { placeId, saved: true };
  }

  async removeFavorite(userId: string, placeIdOrSlug: string): Promise<void> {
    const isUuid = UUID_REGEX.test(placeIdOrSlug);
    const place = await this.prisma.place.findFirst({
      where: isUuid ? { id: placeIdOrSlug } : { slug: placeIdOrSlug.toLowerCase() },
      select: { id: true },
    });
    if (!place) return;
    await this.prisma.favorite.deleteMany({
      where: { userId, placeId: place.id },
    });
  }

  // -------------------------------------------------------------------------
  // Reviews (always start pending until moderator approval)
  // -------------------------------------------------------------------------

  async listApprovedReviews(placeIdOrSlug: string): Promise<ReviewDto[]> {
    const placeId = await this.resolvePublicPlaceId(placeIdOrSlug);
    const rows = await this.prisma.review.findMany({
      where: { placeId, status: 'approved' },
      include: { user: { select: { displayName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map(serializeReview);
  }

  async listUserReviews(userId: string): Promise<ReviewDto[]> {
    const rows = await this.prisma.review.findMany({
      where: { userId },
      include: {
        user: { select: { displayName: true } },
        place: { select: { slug: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map(serializeReview);
  }

  async createReview(
    userId: string,
    placeIdOrSlug: string,
    input: CreateReviewRequestInput,
  ): Promise<ReviewDto> {
    const placeId = await this.resolvePublicPlaceId(placeIdOrSlug);
    const created = await this.prisma.review.create({
      data: {
        userId,
        placeId,
        rating: input.rating,
        body: input.body ?? null,
        status: 'pending',
      },
      include: { user: { select: { displayName: true } } },
    });
    return serializeReview(created);
  }

  // -------------------------------------------------------------------------
  // Stories (always start pending until moderator approval)
  // -------------------------------------------------------------------------

  async listApprovedStories(query: ListStoriesQuery): Promise<{
    items: StorySummaryDto[];
    total: number;
  }> {
    const where: Prisma.StoryWhereInput = {
      status: 'approved',
      ...(query.locale ? { locale: query.locale } : {}),
    };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.story.findMany({
        where,
        include: { author: { select: { displayName: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.story.count({ where }),
    ]);

    return { items: rows.map(serializeStorySummary), total };
  }

  async getApprovedStory(slugOrId: string): Promise<StoryDetailDto> {
    const isUuid = UUID_REGEX.test(slugOrId);
    const story = await this.prisma.story.findFirst({
      where: {
        ...(isUuid ? { id: slugOrId } : { slug: slugOrId.toLowerCase() }),
        status: 'approved',
      },
      include: { author: { select: { displayName: true } } },
    });
    if (!story) {
      throw new ApiError(404, 'NOT_FOUND', 'Story not found.');
    }
    return serializeStoryDetail(story);
  }

  async listUserStories(userId: string): Promise<StorySummaryDto[]> {
    const rows = await this.prisma.story.findMany({
      where: { authorId: userId },
      include: { author: { select: { displayName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map(serializeStorySummary);
  }

  async createStory(userId: string, input: CreateStoryRequestInput): Promise<StoryDetailDto> {
    const slug = input.slug ?? slugifyTitle(input.title);
    try {
      const created = await this.prisma.story.create({
        data: {
          authorId: userId,
          locale: input.locale,
          slug,
          title: input.title,
          summary: input.summary ?? null,
          body: input.body,
          status: 'pending',
        },
        include: { author: { select: { displayName: true } } },
      });
      return serializeStoryDetail(created);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ApiError(409, 'CONFLICT', 'A story with that slug already exists.');
      }
      throw error;
    }
  }

  // -------------------------------------------------------------------------
  // Place Submissions & Reports
  // -------------------------------------------------------------------------

  async listUserSubmissions(userId: string): Promise<PlaceSubmissionDto[]> {
    const rows = await this.prisma.placeSubmission.findMany({
      where: { submitterId: userId },
      include: { submitter: { select: { displayName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map(serializeSubmission);
  }

  async createSubmission(
    userId: string,
    input: CreatePlaceSubmissionRequestInput,
  ): Promise<PlaceSubmissionDto> {
    if (input.placeId) {
      const exists = await this.prisma.place.findUnique({
        where: { id: input.placeId },
        select: { id: true },
      });
      if (!exists) {
        throw new ApiError(422, 'UNPROCESSABLE_ENTITY', 'Referenced placeId does not exist.');
      }
    }

    const created = await this.prisma.placeSubmission.create({
      data: {
        submitterId: userId,
        placeId: input.placeId ?? null,
        payload: {
          suggestedName: input.suggestedName,
          ...(input.areaName ? { areaName: input.areaName } : {}),
          notes: input.notes,
          ...(input.sourceUrl ? { sourceUrl: input.sourceUrl } : {}),
        },
        status: 'pending',
      },
      include: { submitter: { select: { displayName: true } } },
    });
    return serializeSubmission(created);
  }

  async createReport(userId: string, input: CreateReportRequestInput): Promise<ReportDto> {
    const created = await this.prisma.report.create({
      data: {
        reporterId: userId,
        entityType: input.entityType,
        entityId: input.entityId,
        reason: input.reason,
        details: input.details ?? null,
        status: 'open',
      },
    });
    return serializeReport(created);
  }

  // -------------------------------------------------------------------------
  // Moderation queue (moderator + admin)
  // -------------------------------------------------------------------------

  async listModerationReviews(query: ModerationQueueQuery): Promise<{
    items: ReviewDto[];
    total: number;
  }> {
    const where: Prisma.ReviewWhereInput = query.status ? { status: query.status } : {};
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.review.findMany({
        where,
        include: {
          user: { select: { displayName: true } },
          place: { select: { slug: true } },
        },
        orderBy: { createdAt: 'asc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.review.count({ where }),
    ]);
    return { items: rows.map(serializeReview), total };
  }

  async moderateReview(
    reviewId: string,
    decision: ModerationDecisionRequestInput,
    context: { moderatorId: string; requestId: string },
  ): Promise<ReviewDto> {
    const existing = await this.prisma.review.findUnique({ where: { id: reviewId } });
    if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Review not found.');

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.review.update({
        where: { id: reviewId },
        data: { status: decision.status },
        include: {
          user: { select: { displayName: true } },
          place: { select: { slug: true } },
        },
      });
      await tx.moderationLog.create({
        data: {
          moderatorId: context.moderatorId,
          entityType: 'review',
          entityId: reviewId,
          action: decision.status,
          reason: decision.reason ?? null,
        },
      });
      return row;
    });

    await recordAuditLog(this.prisma, {
      actorId: context.moderatorId,
      action: 'moderation.review_updated',
      entityType: 'review',
      entityId: reviewId,
      requestId: context.requestId,
      metadata: { status: decision.status },
    });

    return serializeReview(updated);
  }

  async listModerationStories(query: ModerationQueueQuery): Promise<{
    items: StoryDetailDto[];
    total: number;
  }> {
    const where: Prisma.StoryWhereInput = query.status ? { status: query.status } : {};
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.story.findMany({
        where,
        include: { author: { select: { displayName: true } } },
        orderBy: { createdAt: 'asc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.story.count({ where }),
    ]);
    return { items: rows.map(serializeStoryDetail), total };
  }

  async moderateStory(
    storyId: string,
    decision: ModerationDecisionRequestInput,
    context: { moderatorId: string; requestId: string },
  ): Promise<StoryDetailDto> {
    const existing = await this.prisma.story.findUnique({ where: { id: storyId } });
    if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Story not found.');

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.story.update({
        where: { id: storyId },
        data: { status: decision.status },
        include: { author: { select: { displayName: true } } },
      });
      await tx.moderationLog.create({
        data: {
          moderatorId: context.moderatorId,
          entityType: 'story',
          entityId: storyId,
          action: decision.status,
          reason: decision.reason ?? null,
        },
      });
      return row;
    });

    await recordAuditLog(this.prisma, {
      actorId: context.moderatorId,
      action: 'moderation.story_updated',
      entityType: 'story',
      entityId: storyId,
      requestId: context.requestId,
      metadata: { status: decision.status },
    });

    return serializeStoryDetail(updated);
  }

  async listModerationSubmissions(query: ModerationQueueQuery): Promise<{
    items: PlaceSubmissionDto[];
    total: number;
  }> {
    const where: Prisma.PlaceSubmissionWhereInput = query.status ? { status: query.status } : {};
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.placeSubmission.findMany({
        where,
        include: { submitter: { select: { displayName: true } } },
        orderBy: { createdAt: 'asc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.placeSubmission.count({ where }),
    ]);
    return { items: rows.map(serializeSubmission), total };
  }

  async moderateSubmission(
    submissionId: string,
    decision: ModerationDecisionRequestInput,
    context: { moderatorId: string; requestId: string },
  ): Promise<PlaceSubmissionDto> {
    const existing = await this.prisma.placeSubmission.findUnique({ where: { id: submissionId } });
    if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Submission not found.');

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.placeSubmission.update({
        where: { id: submissionId },
        data: { status: decision.status },
        include: { submitter: { select: { displayName: true } } },
      });
      await tx.moderationLog.create({
        data: {
          moderatorId: context.moderatorId,
          entityType: 'place_submission',
          entityId: submissionId,
          action: decision.status,
          reason: decision.reason ?? null,
        },
      });
      return row;
    });

    await recordAuditLog(this.prisma, {
      actorId: context.moderatorId,
      action: 'moderation.submission_updated',
      entityType: 'place_submission',
      entityId: submissionId,
      requestId: context.requestId,
      metadata: { status: decision.status },
    });

    return serializeSubmission(updated);
  }

  async listReports(query: ReportQueueQuery): Promise<{
    items: ReportDto[];
    total: number;
  }> {
    const where: Prisma.ReportWhereInput = query.status ? { status: query.status } : {};
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.report.findMany({
        where,
        orderBy: { createdAt: 'asc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.report.count({ where }),
    ]);
    return { items: rows.map(serializeReport), total };
  }

  async resolveReport(
    reportId: string,
    decision: ReportDecisionRequestInput,
    context: { moderatorId: string; requestId: string },
  ): Promise<ReportDto> {
    const existing = await this.prisma.report.findUnique({ where: { id: reportId } });
    if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Report not found.');

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.report.update({
        where: { id: reportId },
        data: { status: decision.status },
      });
      await tx.moderationLog.create({
        data: {
          moderatorId: context.moderatorId,
          entityType: 'report',
          entityId: reportId,
          action: decision.status,
          reason: decision.reason ?? null,
        },
      });
      return row;
    });

    await recordAuditLog(this.prisma, {
      actorId: context.moderatorId,
      action: 'moderation.report_updated',
      entityType: 'report',
      entityId: reportId,
      requestId: context.requestId,
      metadata: { status: decision.status },
    });

    return serializeReport(updated);
  }
}
