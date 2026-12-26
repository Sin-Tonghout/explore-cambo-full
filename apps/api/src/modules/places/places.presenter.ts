import type {
  AdministrativeAreaSummaryDto,
  CategoryDto,
  Currency,
  InterestDto,
  Locale,
  OpeningHourDto,
  PlaceCostDto,
  PlaceDetailDto,
  PlaceStatus,
  PlaceSummaryDto,
  PlaceTranslationDto,
  SourceDto,
  VerificationRecordDto,
  VerificationStatus,
} from '@explore-cambo/contracts';
import { serializeAreaSummary } from '../geography/geography.service.js';

const VERIFIED_FRESHNESS_DAYS = 180;
const VERIFIED_FRESHNESS_MS = VERIFIED_FRESHNESS_DAYS * 24 * 60 * 60 * 1000;

export interface RawTranslation {
  locale: string;
  name: string;
  shortDescription: string | null;
  description: string | null;
  history: string | null;
  accessibilityNotes: string | null;
}

export interface RawSource {
  id: string;
  publisher: string;
  title: string;
  sourceUrl: string | null;
  sourceType: string;
  accessedAt: Date;
}

export interface RawVerification {
  id: string;
  entityType: string;
  entityId: string;
  status: string;
  verifiedAt: Date | null;
  notes: string | null;
  source: RawSource | null;
}

export interface RawPlaceRecord {
  id: string;
  slug: string;
  status: string;
  latitude: { toNumber(): number } | number | null;
  longitude: { toNumber(): number } | number | null;
  createdAt: Date;
  updatedAt: Date;
  area: {
    id: string;
    officialCode: string;
    nameEn: string;
    nameKm: string;
    areaType: string;
    parentId: string | null;
    isActive: boolean;
  };
  translations: RawTranslation[];
  categories: Array<{
    category: {
      id: string;
      slug: string;
      nameEn: string;
      nameKm: string;
      parentId: string | null;
      isActive: boolean;
    };
  }>;
  interests: Array<{
    interest: {
      id: string;
      slug: string;
      nameEn: string;
      nameKm: string;
    };
  }>;
}

export interface RawPlaceDetailRecord extends RawPlaceRecord {
  openingHours: Array<{
    id: string;
    weekday: number;
    opensAt: string | null;
    closesAt: string | null;
    isClosed: boolean;
    validFrom: Date | null;
    validTo: Date | null;
    source: RawSource | null;
  }>;
  costs: Array<{
    id: string;
    costType: string;
    amount: { toFixed(digits: number): string } | string | number;
    currency: string;
    isEstimate: boolean;
    notes: string | null;
    source: RawSource | null;
  }>;
}

export function resolveTranslation(
  translations: RawTranslation[],
  requestedLocale: Locale,
): {
  translation: RawTranslation | null;
  resolvedLocale: Locale;
  isFallback: boolean;
} {
  const exact = translations.find((t) => t.locale === requestedLocale);
  if (exact) {
    return { translation: exact, resolvedLocale: requestedLocale, isFallback: false };
  }

  const alternateLocale: Locale = requestedLocale === 'en' ? 'km' : 'en';
  const alternate = translations.find((t) => t.locale === alternateLocale);
  if (alternate) {
    return { translation: alternate, resolvedLocale: alternateLocale, isFallback: true };
  }

  return { translation: null, resolvedLocale: requestedLocale, isFallback: true };
}

export function summarizeVerification(
  placeStatus: string,
  records: RawVerification[],
  now: Date = new Date(),
): { status: VerificationStatus; lastVerifiedAt: string | null } {
  if (placeStatus === 'stale') {
    const latestVerified = records
      .filter((r) => r.verifiedAt !== null)
      .sort((a, b) => (b.verifiedAt?.getTime() ?? 0) - (a.verifiedAt?.getTime() ?? 0))[0];
    return {
      status: 'stale',
      lastVerifiedAt: latestVerified?.verifiedAt?.toISOString() ?? null,
    };
  }

  if (records.length === 0) {
    return { status: 'unknown', lastVerifiedAt: null };
  }

  const sorted = [...records].sort((a, b) => {
    const timeA = a.verifiedAt?.getTime() ?? 0;
    const timeB = b.verifiedAt?.getTime() ?? 0;
    return timeB - timeA;
  });

  const latest = sorted[0]!;
  const status = latest.status as VerificationStatus;
  if (status === 'verified' && latest.verifiedAt) {
    const isStale = now.getTime() - latest.verifiedAt.getTime() > VERIFIED_FRESHNESS_MS;
    return {
      status: isStale ? 'stale' : 'verified',
      lastVerifiedAt: latest.verifiedAt.toISOString(),
    };
  }

  return {
    status,
    lastVerifiedAt: latest.verifiedAt?.toISOString() ?? null,
  };
}

export function serializeSource(source: RawSource): SourceDto {
  return {
    id: source.id,
    publisher: source.publisher,
    title: source.title,
    sourceUrl: source.sourceUrl,
    sourceType: source.sourceType,
    accessedAt: source.accessedAt.toISOString(),
  };
}

export function serializeVerification(record: RawVerification): VerificationRecordDto {
  return {
    id: record.id,
    entityType: record.entityType,
    entityId: record.entityId,
    status: record.status as VerificationStatus,
    verifiedAt: record.verifiedAt?.toISOString() ?? null,
    notes: record.notes,
    source: record.source ? serializeSource(record.source) : null,
  };
}

function toNullableNumber(value: { toNumber(): number } | number | null): number | null {
  if (value === null) return null;
  return typeof value === 'number' ? value : value.toNumber();
}

function toMoneyString(value: { toFixed(digits: number): string } | string | number): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return value.toFixed(2);
  return value.toFixed(2);
}

export function serializeCategory(category: {
  id: string;
  slug: string;
  nameEn: string;
  nameKm: string;
  parentId: string | null;
  isActive: boolean;
}): CategoryDto {
  return {
    id: category.id,
    slug: category.slug,
    nameEn: category.nameEn,
    nameKm: category.nameKm,
    parentId: category.parentId,
    isActive: category.isActive,
  };
}

export function serializeInterest(interest: {
  id: string;
  slug: string;
  nameEn: string;
  nameKm: string;
}): InterestDto {
  return {
    id: interest.id,
    slug: interest.slug,
    nameEn: interest.nameEn,
    nameKm: interest.nameKm,
  };
}

export function serializePlaceSummary(
  place: RawPlaceRecord,
  requestedLocale: Locale,
  verifications: RawVerification[],
): PlaceSummaryDto {
  const resolved = resolveTranslation(place.translations, requestedLocale);
  const verification = summarizeVerification(place.status, verifications);

  return {
    id: place.id,
    slug: place.slug,
    status: place.status as PlaceStatus,
    verificationStatus: verification.status,
    lastVerifiedAt: verification.lastVerifiedAt,
    area: serializeAreaSummary(place.area),
    requestedLocale,
    resolvedLocale: resolved.resolvedLocale,
    isTranslationFallback: resolved.isFallback,
    name: resolved.translation?.name ?? place.slug,
    shortDescription: resolved.translation?.shortDescription ?? null,
    latitude: toNullableNumber(place.latitude),
    longitude: toNullableNumber(place.longitude),
    categories: place.categories.map((entry) => serializeCategory(entry.category)),
    interests: place.interests.map((entry) => serializeInterest(entry.interest)),
  };
}

export function serializePlaceDetail(
  place: RawPlaceDetailRecord,
  requestedLocale: Locale,
  verifications: RawVerification[],
  areaBreadcrumbs: AdministrativeAreaSummaryDto[],
): PlaceDetailDto {
  const summary = serializePlaceSummary(place, requestedLocale, verifications);
  const resolved = resolveTranslation(place.translations, requestedLocale);

  const translations: PlaceTranslationDto[] = place.translations.map((t) => ({
    locale: t.locale as Locale,
    name: t.name,
    shortDescription: t.shortDescription,
    description: t.description,
    history: t.history,
    accessibilityNotes: t.accessibilityNotes,
  }));

  const openingHours: OpeningHourDto[] = place.openingHours.map((h) => ({
    id: h.id,
    weekday: h.weekday,
    opensAt: h.opensAt,
    closesAt: h.closesAt,
    isClosed: h.isClosed,
    validFrom: h.validFrom?.toISOString() ?? null,
    validTo: h.validTo?.toISOString() ?? null,
    source: h.source ? serializeSource(h.source) : null,
  }));

  const costs: PlaceCostDto[] = place.costs.map((c) => ({
    id: c.id,
    costType: c.costType,
    amount: toMoneyString(c.amount),
    currency: c.currency as Currency,
    isEstimate: c.isEstimate,
    notes: c.notes,
    source: c.source ? serializeSource(c.source) : null,
  }));

  return {
    ...summary,
    description: resolved.translation?.description ?? null,
    history: resolved.translation?.history ?? null,
    accessibilityNotes: resolved.translation?.accessibilityNotes ?? null,
    translations,
    openingHours,
    costs,
    verifications: verifications.map(serializeVerification),
    areaBreadcrumbs,
    createdAt: place.createdAt.toISOString(),
    updatedAt: place.updatedAt.toISOString(),
  };
}
