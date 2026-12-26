import type { Locale, RecommendationResponseDto } from '@explore-cambo/contracts';
import type { RecommendationRequestInput } from '@explore-cambo/validation';
import type { DbClient } from '../../shared/prisma.js';
import type { GeographyService } from '../geography/geography.service.js';
import { resolveTranslation, summarizeVerification } from '../places/places.presenter.js';
import {
  type CandidatePlaceInput,
  RANKING_FACTORS,
  rankRecommendationCandidates,
} from './recommendations.engine.js';

export class RecommendationsService {
  constructor(
    private readonly prisma: DbClient,
    private readonly geographyService: GeographyService,
  ) {}

  async loadCandidatePlaces(
    areaIds: string[],
    includeDescendants: boolean,
    locale: Locale,
  ): Promise<CandidatePlaceInput[]> {
    let targetAreaIds = [...new Set(areaIds)];
    if (includeDescendants && targetAreaIds.length > 0) {
      const expanded = await Promise.all(
        targetAreaIds.map((id) => this.geographyService.getDescendantAreaIds(id)),
      );
      targetAreaIds = [...new Set(expanded.flat())];
    }

    if (targetAreaIds.length === 0) return [];

    const places = await this.prisma.place.findMany({
      where: {
        areaId: { in: targetAreaIds },
        status: { in: ['verified', 'stale'] },
      },
      include: {
        area: true,
        translations: true,
        interests: { include: { interest: true } },
        openingHours: true,
        costs: { orderBy: { costType: 'asc' } },
      },
    });

    if (places.length === 0) return [];

    const verifications = await this.prisma.verificationRecord.findMany({
      where: {
        entityType: 'place',
        entityId: { in: places.map((p) => p.id) },
      },
      include: { source: true },
    });

    const verificationsByPlace = new Map<string, typeof verifications>();
    for (const v of verifications) {
      const list = verificationsByPlace.get(v.entityId) ?? [];
      list.push(v);
      verificationsByPlace.set(v.entityId, list);
    }

    return places.map((place): CandidatePlaceInput => {
      const resolved = resolveTranslation(place.translations, locale);
      const verification = summarizeVerification(
        place.status,
        verificationsByPlace.get(place.id) ?? [],
      );
      const primaryCost = place.costs[0] ?? null;

      return {
        id: place.id,
        slug: place.slug,
        areaId: place.areaId,
        areaName: locale === 'km' ? place.area.nameKm : place.area.nameEn,
        name: resolved.translation?.name ?? place.slug,
        verificationStatus: verification.status,
        lastVerifiedAt: verification.lastVerifiedAt,
        latitude: place.latitude !== null ? place.latitude.toNumber() : null,
        longitude: place.longitude !== null ? place.longitude.toNumber() : null,
        interestSlugs: place.interests.map((entry) => entry.interest.slug),
        hasOpeningHours: place.openingHours.length > 0,
        openingHours: place.openingHours.map((h) => ({
          weekday: h.weekday,
          opensAt: h.opensAt,
          closesAt: h.closesAt,
          isClosed: h.isClosed,
        })),
        estimatedCost: primaryCost ? primaryCost.amount.toFixed(2) : null,
        currency: primaryCost ? (primaryCost.currency as 'USD' | 'KHR') : null,
        costIsEstimate: primaryCost ? primaryCost.isEstimate : true,
      };
    });
  }

  async recommend(
    input: RecommendationRequestInput,
  ): Promise<RecommendationResponseDto & { candidateMetaById: Map<string, CandidatePlaceInput> }> {
    const candidatesRaw = await this.loadCandidatePlaces(
      input.areaIds,
      input.includeDescendants,
      input.locale,
    );
    const candidateMetaById = new Map<string, CandidatePlaceInput>(
      candidatesRaw.map((c) => [c.id, c]),
    );

    const { candidates, warnings } = rankRecommendationCandidates(candidatesRaw, {
      requestedAreaIds: input.areaIds,
      interestSlugs: input.interestSlugs,
      budget: input.budget,
      travelerCount: input.travelerCount,
      durationDays: input.durationDays,
      pace: input.pace,
      locale: input.locale,
    });

    return {
      candidates: candidates.slice(0, input.limit),
      warnings,
      rankingFactors: [...RANKING_FACTORS],
      candidateMetaById,
    };
  }
}
