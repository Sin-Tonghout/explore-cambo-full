import type {
  Currency,
  Locale,
  RecommendationCandidateDto,
  RecommendationWarningDto,
  TripPace,
  VerificationStatus,
} from '@explore-cambo/contracts';

export interface CandidatePlaceInput {
  id: string;
  slug: string;
  areaId: string;
  areaName: string;
  name: string;
  verificationStatus: VerificationStatus;
  lastVerifiedAt: string | null;
  latitude: number | null;
  longitude: number | null;
  interestSlugs: string[];
  hasOpeningHours: boolean;
  openingHours: Array<{
    weekday: number;
    opensAt: string | null;
    closesAt: string | null;
    isClosed: boolean;
  }>;
  estimatedCost: string | null;
  currency: Currency | null;
  costIsEstimate: boolean;
}

export interface RankingCriteria {
  requestedAreaIds: string[];
  interestSlugs: string[];
  budget?: {
    amount: number;
    currency: Currency;
    scope: 'total' | 'per_person';
  };
  travelerCount: number;
  durationDays: number;
  pace: TripPace;
  locale: Locale;
}

export interface ScheduledSlotDraft {
  placeId: string;
  titleSnapshot: string;
  sortOrder: number;
  startAt: string | null;
  endAt: string | null;
  durationMinutes: number;
  estimatedCost: string | null;
  currency: Currency | null;
  notes: string | null;
}

export interface ScheduledDayDraft {
  dayNumber: number;
  date: string | null;
  activities: ScheduledSlotDraft[];
  warnings: RecommendationWarningDto[];
}

export const RANKING_FACTORS = [
  'Interest match (up to +40 points)',
  'Direct requested area match (+20 points)',
  'Verification status (verified +20, stale +5, other +0)',
  'Opening-hours confidence (+10 points when recorded)',
  'Cost confidence & same-currency budget alignment (up to +10 points)',
] as const;

export const ACTIVITIES_PER_DAY_BY_PACE: Record<TripPace, number> = {
  relaxed: 2,
  balanced: 3,
  packed: 4,
};

const DEFAULT_SLOT_START_HOURS_UTC: ReadonlyArray<number> = [2, 4, 7, 9]; // 09:00, 11:00, 14:00, 16:00 Asia/Phnom_Penh (UTC+7)
const DEFAULT_ACTIVITY_DURATION_MINUTES = 90;

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(year!, month! - 1, day! + days));
  return dt.toISOString().slice(0, 10);
}

export function getWeekdayFromIsoDate(isoDate: string): number {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(year!, month! - 1, day!)).getUTCDay();
}

export function rankRecommendationCandidates(
  places: CandidatePlaceInput[],
  criteria: RankingCriteria,
): { candidates: RecommendationCandidateDto[]; warnings: RecommendationWarningDto[] } {
  const requestedInterests = new Set(criteria.interestSlugs);
  const directAreas = new Set(criteria.requestedAreaIds);
  const totalBudget = criteria.budget
    ? criteria.budget.scope === 'per_person'
      ? criteria.budget.amount * criteria.travelerCount
      : criteria.budget.amount
    : null;
  const maxActivities = criteria.durationDays * ACTIVITIES_PER_DAY_BY_PACE[criteria.pace];
  const perActivityBudgetGuideline =
    totalBudget !== null && maxActivities > 0 ? totalBudget / maxActivities : null;

  const globalWarnings: RecommendationWarningDto[] = [];

  const ranked = places.map((place): RecommendationCandidateDto => {
    let score = 0;
    const reasons: string[] = [];
    const warnings: RecommendationWarningDto[] = [];

    // 1. Interest match
    if (requestedInterests.size > 0) {
      const matched = place.interestSlugs.filter((slug) => requestedInterests.has(slug));
      if (matched.length > 0) {
        const points = Math.min(40, Math.round((matched.length / requestedInterests.size) * 40));
        score += points;
        reasons.push(`Matches interests: ${matched.join(', ')}`);
      }
    } else {
      score += 20;
      reasons.push('General discovery candidate (no specific interests requested)');
    }

    // 2. Direct area match
    if (directAreas.has(place.areaId)) {
      score += 20;
      reasons.push(`Located directly in requested area (${place.areaName})`);
    } else {
      score += 10;
      reasons.push(`Located within sub-area (${place.areaName})`);
    }

    // 3. Verification confidence
    if (place.verificationStatus === 'verified') {
      score += 20;
      reasons.push('Verified with linked source record');
    } else if (place.verificationStatus === 'stale') {
      score += 5;
      warnings.push({
        code: 'STALE_DATA',
        placeId: place.id,
        message: `${place.name} needs re-verification; confirm hours and prices locally.`,
      });
    }

    // 4. Opening hours confidence
    if (place.hasOpeningHours) {
      score += 10;
      reasons.push('Opening hours recorded');
    } else {
      warnings.push({
        code: 'MISSING_HOURS',
        placeId: place.id,
        message: `Opening hours for ${place.name} are not confirmed.`,
      });
    }

    // 5. Coordinates warning
    if (place.latitude === null || place.longitude === null) {
      warnings.push({
        code: 'MISSING_COORDINATES',
        placeId: place.id,
        message: `Exact coordinates for ${place.name} are not confirmed.`,
      });
    }

    // 6. Cost confidence & budget fit (explicit currency only; no unstated conversion)
    if (place.estimatedCost === null || place.currency === null) {
      warnings.push({
        code: 'MISSING_COST',
        placeId: place.id,
        message: `Entry cost for ${place.name} is not confirmed.`,
      });
    } else if (criteria.budget && perActivityBudgetGuideline !== null) {
      if (place.currency !== criteria.budget.currency) {
        warnings.push({
          code: 'BUDGET_NOT_COMPARABLE',
          placeId: place.id,
          message: `Cost for ${place.name} is in ${place.currency} while budget is in ${criteria.budget.currency}; not silently converted.`,
        });
      } else {
        const numericCost = Number(place.estimatedCost) * criteria.travelerCount;
        if (numericCost <= totalBudget!) {
          score += numericCost <= perActivityBudgetGuideline * 1.5 ? 10 : 5;
          reasons.push(
            `Estimated ${place.currency} cost fits within stated ${criteria.budget.currency} budget`,
          );
        }
      }
    } else {
      score += 5;
      reasons.push(`Cost listed in ${place.currency}`);
    }

    return {
      placeId: place.id,
      slug: place.slug,
      name: place.name,
      areaId: place.areaId,
      areaName: place.areaName,
      verificationStatus: place.verificationStatus,
      lastVerifiedAt: place.lastVerifiedAt,
      latitude: place.latitude,
      longitude: place.longitude,
      estimatedCost: place.estimatedCost,
      currency: place.currency,
      score,
      reasons,
      warnings,
    };
  });

  // Deterministic tie-breaking: higher score, then verified, then slug ascending.
  ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.verificationStatus !== b.verificationStatus) {
      if (a.verificationStatus === 'verified') return -1;
      if (b.verificationStatus === 'verified') return 1;
    }
    return a.slug.localeCompare(b.slug);
  });

  if (ranked.length === 0) {
    globalWarnings.push({
      code: 'INSUFFICIENT_CANDIDATES',
      message: 'No verified or stale published places match the selected areas.',
    });
  }

  return { candidates: ranked, warnings: globalWarnings };
}

export function buildDaySchedules(options: {
  candidates: RecommendationCandidateDto[];
  candidateMetaById: Map<string, CandidatePlaceInput>;
  durationDays: number;
  startDate?: string;
  pace: TripPace;
  routingAvailable: boolean;
  excludePlaceIds?: Set<string>;
  startingSortOrder?: number;
  dayNumberOffset?: number;
}): { days: ScheduledDayDraft[]; warnings: RecommendationWarningDto[] } {
  const slotsPerDay = ACTIVITIES_PER_DAY_BY_PACE[options.pace];
  const excluded = options.excludePlaceIds ?? new Set<string>();
  const available = options.candidates.filter((c) => !excluded.has(c.placeId));
  const globalWarnings: RecommendationWarningDto[] = [];
  const days: ScheduledDayDraft[] = [];

  let cursor = 0;

  for (let i = 0; i < options.durationDays; i += 1) {
    const dayNumber = (options.dayNumberOffset ?? 0) + i + 1;
    const date = options.startDate ? addDaysToIsoDate(options.startDate, i) : null;
    const weekday = date ? getWeekdayFromIsoDate(date) : null;
    const dayWarnings: RecommendationWarningDto[] = [];
    const activities: ScheduledSlotDraft[] = [];

    for (let slot = 0; slot < slotsPerDay; slot += 1) {
      if (cursor >= available.length) {
        dayWarnings.push({
          code: 'INSUFFICIENT_CANDIDATES',
          dayNumber,
          message: `Day ${dayNumber} has fewer stops than the ${options.pace} pace target because not enough published places matched.`,
        });
        break;
      }

      const candidate = available[cursor]!;
      cursor += 1;

      const meta = options.candidateMetaById.get(candidate.placeId);
      const startHourUtc = DEFAULT_SLOT_START_HOURS_UTC[slot] ?? 9;
      let startAt: string | null = null;
      let endAt: string | null = null;

      if (date) {
        const startDateObj = new Date(
          `${date}T${String(startHourUtc).padStart(2, '0')}:00:00.000Z`,
        );
        const endDateObj = new Date(
          startDateObj.getTime() + DEFAULT_ACTIVITY_DURATION_MINUTES * 60_000,
        );
        startAt = startDateObj.toISOString();
        endAt = endDateObj.toISOString();
      }

      if (weekday !== null && meta?.hasOpeningHours) {
        const matchingHours = meta.openingHours.filter((h) => h.weekday === weekday);
        const explicitlyClosed = matchingHours.length > 0 && matchingHours.every((h) => h.isClosed);
        if (explicitlyClosed) {
          dayWarnings.push({
            code: 'OUTSIDE_OPENING_HOURS',
            placeId: candidate.placeId,
            dayNumber,
            message: `${candidate.name} is recorded as closed on day ${dayNumber}. Verify locally before visiting.`,
          });
        }
      }

      for (const w of candidate.warnings) {
        dayWarnings.push({ ...w, dayNumber });
      }

      activities.push({
        placeId: candidate.placeId,
        titleSnapshot: candidate.name,
        sortOrder: (options.startingSortOrder ?? 0) + slot,
        startAt,
        endAt,
        durationMinutes: DEFAULT_ACTIVITY_DURATION_MINUTES,
        estimatedCost: candidate.estimatedCost,
        currency: candidate.currency,
        notes: candidate.reasons.join(' · ') || null,
      });
    }

    if (activities.length > 1 && !options.routingAvailable) {
      dayWarnings.push({
        code: 'UNCONFIRMED_TRAVEL_TIME',
        dayNumber,
        message: `Travel times between stops on day ${dayNumber} are not confirmed because no routing provider is configured.`,
      });
    }

    days.push({ dayNumber, date, activities, warnings: dayWarnings });
    globalWarnings.push(...dayWarnings);
  }

  return { days, warnings: globalWarnings };
}

export function detectActivityOverlaps(
  days: Array<{
    dayNumber: number;
    activities: Array<{
      id: string;
      titleSnapshot: string;
      startAt: Date | null;
      endAt: Date | null;
    }>;
  }>,
): RecommendationWarningDto[] {
  const warnings: RecommendationWarningDto[] = [];

  for (const day of days) {
    const timed = day.activities
      .filter(
        (a): a is typeof a & { startAt: Date; endAt: Date } =>
          a.startAt !== null && a.endAt !== null,
      )
      .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());

    for (let i = 1; i < timed.length; i += 1) {
      const prev = timed[i - 1]!;
      const curr = timed[i]!;
      if (curr.startAt.getTime() < prev.endAt.getTime()) {
        warnings.push({
          code: 'SCHEDULE_OVERLAP',
          dayNumber: day.dayNumber,
          message: `Day ${day.dayNumber}: "${curr.titleSnapshot}" overlaps with "${prev.titleSnapshot}".`,
        });
      }
    }
  }

  return warnings;
}
