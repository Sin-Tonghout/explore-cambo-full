export const SUPPORTED_LOCALES = ['en', 'km'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const CURRENCIES = ['USD', 'KHR'] as const;
export type Currency = (typeof CURRENCIES)[number];

export const VERIFICATION_STATUSES = [
  'verified',
  'community_reported',
  'estimated',
  'unknown',
  'stale',
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const AREA_TYPES = [
  'capital',
  'province',
  'municipality',
  'district',
  'khan',
  'commune',
  'sangkat',
  'village',
] as const;
export type AreaType = (typeof AREA_TYPES)[number];

export const USER_ROLES = ['traveler', 'moderator', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const PLACE_STATUSES = [
  'draft',
  'pending_review',
  'verified',
  'stale',
  'rejected',
  'archived',
] as const;
export type PlaceStatus = (typeof PLACE_STATUSES)[number];

export const RIGHTS_STATUSES = ['cleared', 'pending_review', 'restricted', 'withdrawn'] as const;
export type RightsStatus = (typeof RIGHTS_STATUSES)[number];

export const API_ERROR_CODES = [
  'BAD_REQUEST',
  'VALIDATION_ERROR',
  'UNAUTHORIZED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'UNPROCESSABLE_ENTITY',
  'RATE_LIMITED',
  'INTERNAL_ERROR',
] as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export interface ApiMeta {
  requestId: string;
}

export interface PaginationMeta extends ApiMeta {
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}

export interface ApiSuccessResponse<T, M extends ApiMeta = ApiMeta> {
  data: T;
  meta: M;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
  code?: string;
}

export interface ApiErrorResponse {
  error: {
    code: ApiErrorCode;
    message: string;
    details: ApiErrorDetail[];
    requestId: string;
  };
}

export interface HealthCheckResult {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  timestamp: string;
  uptimeSeconds: number;
  environment: string;
  database: {
    status: 'not_configured' | 'connected' | 'unreachable';
  };
}

export interface AuthUserDto {
  id: string;
  email: string;
  username: string | null;
  displayName: string;
  roles: UserRole[];
  createdAt: string;
  updatedAt: string;
}

export interface CsrfTokenDto {
  csrfToken: string;
}

export interface GeographySourceDto {
  id: string;
  versionLabel: string;
  publisher: string;
  title: string;
  sourceUrl: string | null;
  license: string | null;
  publishedAt: string | null;
  effectiveFrom: string | null;
  importedAt: string;
}

export interface AdministrativeAreaSummaryDto {
  id: string;
  officialCode: string;
  nameEn: string;
  nameKm: string;
  areaType: AreaType;
  parentId: string | null;
  isActive: boolean;
}

export interface AdministrativeAreaDetailDto extends AdministrativeAreaSummaryDto {
  parent: AdministrativeAreaSummaryDto | null;
  childrenCount: number;
  source: GeographySourceDto;
  effectiveFrom: string | null;
  effectiveTo: string | null;
}

export interface GeographyImportIssue {
  officialCode?: string;
  field?: string;
  message: string;
}

export interface GeographyImportSummaryDto {
  dryRun: boolean;
  versionLabel: string;
  totalReceived: number;
  createdCount: number;
  updatedCount: number;
}

export interface SourceDto {
  id: string;
  publisher: string;
  title: string;
  sourceUrl: string | null;
  sourceType: string;
  accessedAt: string;
}

export interface VerificationRecordDto {
  id: string;
  entityType: string;
  entityId: string;
  status: VerificationStatus;
  verifiedAt: string | null;
  notes: string | null;
  source: SourceDto | null;
}

export interface CategoryDto {
  id: string;
  slug: string;
  nameEn: string;
  nameKm: string;
  parentId: string | null;
  isActive: boolean;
}

export interface InterestDto {
  id: string;
  slug: string;
  nameEn: string;
  nameKm: string;
}

export interface PlaceTranslationDto {
  locale: Locale;
  name: string;
  shortDescription: string | null;
  description: string | null;
  history: string | null;
  accessibilityNotes: string | null;
}

export interface OpeningHourDto {
  id: string;
  weekday: number;
  opensAt: string | null;
  closesAt: string | null;
  isClosed: boolean;
  validFrom: string | null;
  validTo: string | null;
  source: SourceDto | null;
}

export interface PlaceCostDto {
  id: string;
  costType: string;
  amount: string;
  currency: Currency;
  isEstimate: boolean;
  notes: string | null;
  source: SourceDto | null;
}

export interface PlaceSummaryDto {
  id: string;
  slug: string;
  status: PlaceStatus;
  verificationStatus: VerificationStatus;
  lastVerifiedAt: string | null;
  area: AdministrativeAreaSummaryDto;
  requestedLocale: Locale;
  resolvedLocale: Locale;
  isTranslationFallback: boolean;
  name: string;
  shortDescription: string | null;
  latitude: number | null;
  longitude: number | null;
  categories: CategoryDto[];
  interests: InterestDto[];
}

export interface PlaceDetailDto extends PlaceSummaryDto {
  description: string | null;
  history: string | null;
  accessibilityNotes: string | null;
  translations: PlaceTranslationDto[];
  openingHours: OpeningHourDto[];
  costs: PlaceCostDto[];
  verifications: VerificationRecordDto[];
  areaBreadcrumbs: AdministrativeAreaSummaryDto[];
  createdAt: string;
  updatedAt: string;
}

export interface SearchSuggestionDto {
  type: 'place' | 'area';
  id: string;
  slug?: string;
  officialCode?: string;
  areaType?: AreaType;
  label: string;
  secondaryLabel: string | null;
}

export interface BoundingBox {
  minLng: number;
  minLat: number;
  maxLng: number;
  maxLat: number;
}

export const ROUTE_MODES = ['car', 'motorbike', 'tuk_tuk', 'walking', 'bus', 'unknown'] as const;
export type RouteMode = (typeof ROUTE_MODES)[number];

export interface RouteEstimateDto {
  status: 'available' | 'unavailable';
  mode: RouteMode;
  durationMinutes: number | null;
  distanceKm: number | null;
  isEstimate: boolean;
  isStale: boolean;
  source: string | null;
  retrievedAt: string | null;
  warning: string | null;
}

export const TRIP_PACES = ['relaxed', 'balanced', 'packed'] as const;
export type TripPace = (typeof TRIP_PACES)[number];

export const TRIP_STATUSES = ['draft', 'planned', 'completed', 'archived'] as const;
export type TripStatus = (typeof TRIP_STATUSES)[number];

export const TRIP_VISIBILITIES = ['private', 'shared_link', 'public'] as const;
export type TripVisibility = (typeof TRIP_VISIBILITIES)[number];

export const TRIP_PERMISSIONS = ['view', 'edit'] as const;
export type TripPermission = (typeof TRIP_PERMISSIONS)[number];

export interface RecommendationWarningDto {
  code:
    | 'MISSING_HOURS'
    | 'MISSING_COST'
    | 'STALE_DATA'
    | 'UNCONFIRMED_TRAVEL_TIME'
    | 'MISSING_COORDINATES'
    | 'INSUFFICIENT_CANDIDATES'
    | 'SCHEDULE_OVERLAP'
    | 'OUTSIDE_OPENING_HOURS'
    | 'BUDGET_NOT_COMPARABLE'
    | 'PROTECTED_ACTIVITIES_PRESERVED';
  message: string;
  placeId?: string;
  dayNumber?: number;
}

export interface RecommendationCandidateDto {
  placeId: string;
  slug: string;
  name: string;
  areaId: string;
  areaName: string;
  verificationStatus: VerificationStatus;
  lastVerifiedAt: string | null;
  latitude: number | null;
  longitude: number | null;
  estimatedCost: string | null;
  currency: Currency | null;
  score: number;
  reasons: string[];
  warnings: RecommendationWarningDto[];
}

export interface RecommendationResponseDto {
  candidates: RecommendationCandidateDto[];
  warnings: RecommendationWarningDto[];
  rankingFactors: string[];
}

export interface TripActivityDto {
  id: string;
  dayId: string;
  placeId: string | null;
  placeSlug?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  titleSnapshot: string;
  sortOrder: number;
  startAt: string | null;
  endAt: string | null;
  durationMinutes: number | null;
  notes: string | null;
  isLocked: boolean;
  isUserEdited: boolean;
  estimatedCost: string | null;
  currency: Currency | null;
  version: number;
}

export interface TripDayDto {
  id: string;
  tripId: string;
  dayNumber: number;
  date: string | null;
  notes: string | null;
  activities: TripActivityDto[];
}

export interface TripSummaryDto {
  id: string;
  ownerId: string;
  title: string;
  startDate: string | null;
  timezone: string;
  status: TripStatus;
  visibility: TripVisibility;
  version: number;
  dayCount: number;
  permission: TripPermission;
  createdAt: string;
  updatedAt: string;
}

export interface TripDetailDto extends TripSummaryDto {
  destinations: Array<{
    areaId: string;
    sortOrder: number;
    area: AdministrativeAreaSummaryDto;
  }>;
  days: TripDayDto[];
  warnings: RecommendationWarningDto[];
}

export interface TripRecalculateResultDto {
  trip: TripDetailDto;
  warnings: RecommendationWarningDto[];
  totalsByCurrency: Array<{
    currency: Currency;
    estimatedTotal: string;
  }>;
  unpricedActivityCount: number;
  routeEstimates: Array<{
    dayNumber: number;
    fromActivityId: string;
    toActivityId: string;
    estimate: RouteEstimateDto;
  }>;
}

export const EXPENSE_SPLIT_TYPES = ['shared', 'per_person'] as const;
export type ExpenseSplitType = (typeof EXPENSE_SPLIT_TYPES)[number];

export const EXPENSE_STATUSES = ['estimated', 'actual'] as const;
export type ExpenseStatus = (typeof EXPENSE_STATUSES)[number];

export interface ExchangeRateDto {
  id: string;
  baseCurrency: Currency;
  quoteCurrency: Currency;
  rate: string;
  source: string;
  effectiveDate: string;
  retrievedAt: string;
}

export interface TripExpenseDto {
  id: string;
  tripId: string;
  dayId: string | null;
  activityId: string | null;
  category: string;
  description: string;
  amount: string;
  currency: Currency;
  payerUserId: string | null;
  splitType: ExpenseSplitType;
  status: ExpenseStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CurrencyBreakdownDto {
  currency: Currency;
  estimatedTotal: string;
  actualTotal: string;
  combinedTotal: string;
  perPersonTotal: string;
}

export interface TripBudgetSummaryDto {
  tripId: string;
  travelerCount: number;
  expenses: TripExpenseDto[];
  totalsByCurrency: CurrencyBreakdownDto[];
  dailyTotals: Array<{
    dayId: string | null;
    dayNumber: number | null;
    totalsByCurrency: CurrencyBreakdownDto[];
  }>;
  categoryTotals: Array<{
    category: string;
    totalsByCurrency: CurrencyBreakdownDto[];
  }>;
  exchangeRate: ExchangeRateDto | null;
  convertedTotals: {
    USD: { total: string; perPerson: string };
    KHR: { total: string; perPerson: string };
  } | null;
}

export interface TripShareLinkDto {
  id: string;
  tripId: string;
  permission: TripPermission;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface TripShareLinkCreatedDto extends TripShareLinkDto {
  token: string;
}

export interface SharedTripViewDto {
  title: string;
  startDate: string | null;
  timezone: string;
  status: TripStatus;
  destinations: Array<{
    areaId: string;
    sortOrder: number;
    area: AdministrativeAreaSummaryDto;
  }>;
  days: TripDayDto[];
  warnings: RecommendationWarningDto[];
  permission: TripPermission;
  expiresAt: string | null;
}

export const MODERATION_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'flagged',
  'removed',
] as const;
export type ModerationStatus = (typeof MODERATION_STATUSES)[number];

export const REPORT_STATUSES = ['open', 'reviewing', 'resolved', 'dismissed'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const REPORT_ENTITY_TYPES = ['place', 'review', 'story', 'place_submission'] as const;
export type ReportEntityType = (typeof REPORT_ENTITY_TYPES)[number];

export interface FavoritePlaceDto {
  placeId: string;
  slug: string;
  name: string;
  areaName: string;
  areaType: AreaType;
  verificationStatus: VerificationStatus;
  createdAt: string;
}

export interface ReviewDto {
  id: string;
  placeId: string;
  placeSlug?: string;
  userId: string;
  authorName: string;
  rating: number;
  body: string | null;
  status: ModerationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StorySummaryDto {
  id: string;
  slug: string;
  locale: Locale;
  authorId: string;
  authorName: string;
  title: string;
  summary: string | null;
  status: ModerationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StoryDetailDto extends StorySummaryDto {
  body: string;
}

export interface PlaceSubmissionDto {
  id: string;
  submitterId: string;
  submitterName: string;
  placeId: string | null;
  payload: Record<string, unknown>;
  status: ModerationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ReportDto {
  id: string;
  reporterId: string | null;
  entityType: string;
  entityId: string;
  reason: string;
  details: string | null;
  status: ReportStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ModerationLogDto {
  id: string;
  moderatorId: string;
  moderatorName?: string;
  entityType: string;
  entityId: string;
  action: string;
  reason: string | null;
  createdAt: string;
}

export interface AdminOverviewDto {
  placesByStatus: Record<PlaceStatus, number>;
  areasCount: number;
  usersCount: number;
  pendingModeration: {
    reviews: number;
    stories: number;
    submissions: number;
    total: number;
  };
  openReports: number;
  mediaPendingReview: number;
}

export interface AdminUserDto {
  id: string;
  email: string;
  username: string | null;
  displayName: string;
  status: 'active' | 'suspended' | 'deleted';
  roles: UserRole[];
  createdAt: string;
  updatedAt: string;
}

export interface MediaAssetDto {
  id: string;
  storageKey: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  creator: string | null;
  sourceUrl: string | null;
  license: string | null;
  attribution: string | null;
  rightsStatus: RightsStatus;
  uploadedById: string | null;
  createdAt: string;
}

export interface AuditLogDto {
  id: string;
  actorId: string | null;
  actorName: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  requestId: string | null;
  createdAt: string;
}
