import { z } from 'zod';
import {
  AREA_TYPES,
  CURRENCIES,
  EXPENSE_SPLIT_TYPES,
  EXPENSE_STATUSES,
  MODERATION_STATUSES,
  PLACE_STATUSES,
  REPORT_ENTITY_TYPES,
  REPORT_STATUSES,
  RIGHTS_STATUSES,
  ROUTE_MODES,
  SUPPORTED_LOCALES,
  TRIP_PACES,
  TRIP_STATUSES,
  TRIP_VISIBILITIES,
  USER_ROLES,
  VERIFICATION_STATUSES,
} from '@explore-cambo/contracts';

export const localeSchema = z.enum(SUPPORTED_LOCALES);
export const currencySchema = z.enum(CURRENCIES);
export const verificationStatusSchema = z.enum(VERIFICATION_STATUSES);
export const areaTypeSchema = z.enum(AREA_TYPES);
export const userRoleSchema = z.enum(USER_ROLES);
export const placeStatusSchema = z.enum(PLACE_STATUSES);
export const routeModeSchema = z.enum(ROUTE_MODES);
export const tripPaceSchema = z.enum(TRIP_PACES);
export const tripStatusSchema = z.enum(TRIP_STATUSES);
export const tripVisibilitySchema = z.enum(TRIP_VISIBILITIES);
export const expenseSplitTypeSchema = z.enum(EXPENSE_SPLIT_TYPES);
export const expenseStatusSchema = z.enum(EXPENSE_STATUSES);
export const moderationStatusSchema = z.enum(MODERATION_STATUSES);
export const reportStatusSchema = z.enum(REPORT_STATUSES);
export const reportEntityTypeSchema = z.enum(REPORT_ENTITY_TYPES);
export const rightsStatusSchema = z.enum(RIGHTS_STATUSES);

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export const officialCodeSchema = z
  .string()
  .trim()
  .min(1, 'Official area code is required')
  .max(32, 'Official area code is too long')
  .regex(/^[0-9A-Za-z-]+$/, 'Official area code must preserve exact alphanumeric string format');

export const coordinatesSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export const moneyAmountSchema = z.object({
  amount: z.number().finite().nonnegative(),
  currency: currencySchema,
});

export type CoordinatesInput = z.infer<typeof coordinatesSchema>;
export type MoneyAmountInput = z.infer<typeof moneyAmountSchema>;

export const normalizedEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email address')
  .max(254, 'Email address is too long');

export const normalizedUsernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Username must be at least 3 characters')
  .max(64, 'Username must be 64 characters or fewer')
  .regex(
    /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/,
    'Username may only contain lowercase letters, numbers, dots, underscores, and hyphens',
  );

export const passwordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters')
  .max(128, 'Password must be 128 characters or fewer');

export const displayNameSchema = z
  .string()
  .trim()
  .min(2, 'Display name must be at least 2 characters')
  .max(120, 'Display name must be 120 characters or fewer');

export const registerRequestSchema = z
  .object({
    email: normalizedEmailSchema,
    password: passwordSchema,
    displayName: displayNameSchema,
    username: normalizedUsernameSchema.optional(),
  })
  .strict();

export const loginRequestSchema = z
  .object({
    email: normalizedEmailSchema,
    password: z.string().min(1, 'Password is required').max(128, 'Password is too long'),
  })
  .strict();

export const updateProfileRequestSchema = z
  .object({
    displayName: displayNameSchema.optional(),
    username: normalizedUsernameSchema.nullable().optional(),
  })
  .strict()
  .refine((data) => data.displayName !== undefined || data.username !== undefined, {
    message: 'Provide at least one field to update',
  });

export type RegisterRequestInput = z.infer<typeof registerRequestSchema>;
export type LoginRequestInput = z.infer<typeof loginRequestSchema>;
export type UpdateProfileRequestInput = z.infer<typeof updateProfileRequestSchema>;

const booleanQuerySchema = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

const safeUrlSchema = z
  .string()
  .trim()
  .url('Must be a valid URL')
  .max(1000)
  .refine(
    (value) => value.startsWith('https://') || value.startsWith('http://'),
    'URL must use http or https protocol',
  );

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(180)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must contain lowercase letters, numbers, and hyphens');

export const uuidSchema = z.string().uuid('Must be a valid UUID');

export const listAreasQuerySchema = paginationQuerySchema.extend({
  type: areaTypeSchema.optional(),
  parentId: uuidSchema.optional(),
  q: z.string().trim().max(120).optional(),
});

export const geographyAreaInputSchema = z
  .object({
    officialCode: officialCodeSchema,
    nameEn: z.string().trim().min(1).max(200),
    nameKm: z.string().trim().min(1).max(200),
    areaType: areaTypeSchema,
    parentCode: officialCodeSchema.nullable().optional(),
    effectiveFrom: z.string().datetime().optional(),
    effectiveTo: z.string().datetime().optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const geographyImportRequestSchema = z
  .object({
    dryRun: z.boolean().default(false),
    source: z
      .object({
        versionLabel: z.string().trim().min(1).max(100),
        publisher: z.string().trim().min(1).max(200),
        title: z.string().trim().min(1).max(255),
        sourceUrl: safeUrlSchema.optional(),
        license: z.string().trim().min(1).max(200).optional(),
        publishedAt: z.string().datetime().optional(),
        effectiveFrom: z.string().datetime().optional(),
      })
      .strict(),
    areas: z.array(geographyAreaInputSchema).min(1, 'At least one administrative area is required'),
  })
  .strict();

export const bboxSchema = z
  .string()
  .trim()
  .transform((raw, ctx) => {
    const parts = raw.split(',').map((part) => Number(part.trim()));
    if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
      ctx.addIssue({
        code: 'custom',
        message: 'bbox must contain 4 comma-separated numbers: minLng,minLat,maxLng,maxLat',
      });
      return z.NEVER;
    }
    const [minLng, minLat, maxLng, maxLat] = parts as [number, number, number, number];
    if (minLng < -180 || maxLng > 180 || minLat < -90 || maxLat > 90) {
      ctx.addIssue({
        code: 'custom',
        message: 'bbox coordinates are out of valid latitude/longitude bounds',
      });
      return z.NEVER;
    }
    if (minLng >= maxLng || minLat >= maxLat) {
      ctx.addIssue({
        code: 'custom',
        message: 'bbox requires minLng < maxLng and minLat < maxLat',
      });
      return z.NEVER;
    }
    return { minLng, minLat, maxLng, maxLat };
  });

export const routeEstimateRequestSchema = z
  .object({
    origin: coordinatesSchema,
    destination: coordinatesSchema,
    mode: routeModeSchema.default('unknown'),
  })
  .strict();

export const listPlacesQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().max(120).optional(),
  areaId: uuidSchema.optional(),
  includeDescendants: booleanQuerySchema.default(false),
  category: z.string().trim().max(100).optional(),
  interest: z.string().trim().max(100).optional(),
  bbox: bboxSchema.optional(),
  locale: localeSchema.default('en'),
});

export const adminListPlacesQuerySchema = listPlacesQuerySchema.extend({
  status: placeStatusSchema.optional(),
});

export const placeDetailQuerySchema = z.object({
  locale: localeSchema.default('en'),
});

export const searchSuggestionsQuerySchema = z.object({
  q: z.string().trim().min(1).max(120),
  locale: localeSchema.default('en'),
});

export const placeTranslationInputSchema = z
  .object({
    locale: localeSchema,
    name: z.string().trim().min(1).max(200),
    shortDescription: z.string().trim().max(500).nullable().optional(),
    description: z.string().trim().max(20000).nullable().optional(),
    history: z.string().trim().max(20000).nullable().optional(),
    accessibilityNotes: z.string().trim().max(5000).nullable().optional(),
  })
  .strict();

const timeHmSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour HH:MM format');

export const openingHourInputSchema = z
  .object({
    weekday: z.number().int().min(0).max(6),
    opensAt: timeHmSchema.nullable().optional(),
    closesAt: timeHmSchema.nullable().optional(),
    isClosed: z.boolean().default(false),
    validFrom: z.string().datetime().nullable().optional(),
    validTo: z.string().datetime().nullable().optional(),
    sourceId: uuidSchema.nullable().optional(),
  })
  .strict();

export const placeCostInputSchema = z
  .object({
    costType: z.string().trim().min(1).max(64),
    amount: z.number().finite().nonnegative().max(999999999.99),
    currency: currencySchema,
    isEstimate: z.boolean().default(true),
    notes: z.string().trim().max(500).nullable().optional(),
    sourceId: uuidSchema.nullable().optional(),
  })
  .strict();

export const createPlaceRequestSchema = z
  .object({
    slug: slugSchema,
    areaId: uuidSchema,
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    status: placeStatusSchema.default('draft'),
    translations: z
      .array(placeTranslationInputSchema)
      .min(1, 'At least one translation is required'),
    categoryIds: z.array(uuidSchema).optional(),
    interestIds: z.array(uuidSchema).optional(),
    openingHours: z.array(openingHourInputSchema).optional(),
    costs: z.array(placeCostInputSchema).optional(),
  })
  .strict()
  .refine(
    (data) =>
      (data.latitude === undefined || data.latitude === null) ===
      (data.longitude === undefined || data.longitude === null),
    { message: 'Provide both latitude and longitude, or omit both' },
  );

export const updatePlaceRequestSchema = z
  .object({
    slug: slugSchema.optional(),
    areaId: uuidSchema.optional(),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    status: placeStatusSchema.optional(),
    translations: z.array(placeTranslationInputSchema).min(1).optional(),
    categoryIds: z.array(uuidSchema).optional(),
    interestIds: z.array(uuidSchema).optional(),
    openingHours: z.array(openingHourInputSchema).optional(),
    costs: z.array(placeCostInputSchema).optional(),
  })
  .strict()
  .refine(
    (data) => {
      const hasLat = data.latitude !== undefined;
      const hasLng = data.longitude !== undefined;
      if (hasLat !== hasLng) return false;
      if (hasLat && hasLng && (data.latitude === null) !== (data.longitude === null)) return false;
      return true;
    },
    { message: 'Provide both latitude and longitude together (or both null)' },
  );

export const createCategoryRequestSchema = z
  .object({
    slug: slugSchema,
    nameEn: z.string().trim().min(1).max(120),
    nameKm: z.string().trim().min(1).max(120),
    parentId: uuidSchema.nullable().optional(),
    isActive: z.boolean().default(true),
  })
  .strict();

export const createInterestRequestSchema = z
  .object({
    slug: slugSchema,
    nameEn: z.string().trim().min(1).max(120),
    nameKm: z.string().trim().min(1).max(120),
  })
  .strict();

export const createSourceRequestSchema = z
  .object({
    publisher: z.string().trim().min(1).max(200),
    title: z.string().trim().min(1).max(255),
    sourceUrl: safeUrlSchema.nullable().optional(),
    sourceType: z.string().trim().min(1).max(64),
    accessedAt: z.string().datetime(),
  })
  .strict();

export const createVerificationRequestSchema = z
  .object({
    entityType: z.enum(['place', 'opening_hour', 'place_cost', 'administrative_area']),
    entityId: uuidSchema,
    sourceId: uuidSchema.nullable().optional(),
    status: verificationStatusSchema,
    verifiedAt: z.string().datetime().nullable().optional(),
    notes: z.string().trim().max(5000).nullable().optional(),
  })
  .strict()
  .refine((data) => data.status !== 'verified' || Boolean(data.sourceId), {
    message: 'A verified status requires a linked sourceId',
  });

export type ListAreasQuery = z.infer<typeof listAreasQuerySchema>;
export type GeographyAreaInput = z.infer<typeof geographyAreaInputSchema>;
export type GeographyImportRequestInput = z.infer<typeof geographyImportRequestSchema>;
export type ListPlacesQuery = z.infer<typeof listPlacesQuerySchema>;
export type AdminListPlacesQuery = z.infer<typeof adminListPlacesQuerySchema>;
export type CreatePlaceRequestInput = z.infer<typeof createPlaceRequestSchema>;
export type UpdatePlaceRequestInput = z.infer<typeof updatePlaceRequestSchema>;
export type CreateCategoryRequestInput = z.infer<typeof createCategoryRequestSchema>;
export type CreateInterestRequestInput = z.infer<typeof createInterestRequestSchema>;
export type CreateSourceRequestInput = z.infer<typeof createSourceRequestSchema>;
export type CreateVerificationRequestInput = z.infer<typeof createVerificationRequestSchema>;
export type RouteEstimateRequestInput = z.infer<typeof routeEstimateRequestSchema>;

const isoDateOnlySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format');

export const recommendationRequestSchema = z
  .object({
    areaIds: z.array(uuidSchema).min(1, 'Select at least one destination area').max(10),
    includeDescendants: z.boolean().default(true),
    durationDays: z.number().int().min(1).max(30).default(3),
    startDate: isoDateOnlySchema.optional(),
    travelerCount: z.number().int().min(1).max(50).default(1),
    budget: z
      .object({
        amount: z.number().finite().positive().max(1_000_000_000),
        currency: currencySchema,
        scope: z.enum(['total', 'per_person']).default('total'),
      })
      .strict()
      .optional(),
    interestSlugs: z.array(slugSchema).max(20).default([]),
    pace: tripPaceSchema.default('balanced'),
    transportMode: routeModeSchema.default('unknown'),
    startingPoint: coordinatesSchema.optional(),
    locale: localeSchema.default('en'),
    limit: z.number().int().min(1).max(50).default(20),
  })
  .strict();

export const generateTripRequestSchema = recommendationRequestSchema
  .extend({
    title: z.string().trim().min(2).max(180).optional(),
    timezone: z.string().trim().min(1).max(64).default('Asia/Phnom_Penh'),
  })
  .strict();

export const createTripRequestSchema = z
  .object({
    title: z.string().trim().min(2).max(180),
    startDate: isoDateOnlySchema.nullable().optional(),
    timezone: z.string().trim().min(1).max(64).default('Asia/Phnom_Penh'),
    durationDays: z.number().int().min(1).max(30).default(1),
    destinationAreaIds: z.array(uuidSchema).max(10).default([]),
    visibility: tripVisibilitySchema.default('private'),
  })
  .strict();

export const updateTripRequestSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
    title: z.string().trim().min(2).max(180).optional(),
    startDate: isoDateOnlySchema.nullable().optional(),
    timezone: z.string().trim().min(1).max(64).optional(),
    status: tripStatusSchema.optional(),
    visibility: tripVisibilitySchema.optional(),
  })
  .strict();

export const addTripDayRequestSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
    date: isoDateOnlySchema.nullable().optional(),
    notes: z.string().trim().max(5000).nullable().optional(),
  })
  .strict();

export const createTripActivityRequestSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
    dayId: uuidSchema,
    placeId: uuidSchema.nullable().optional(),
    titleSnapshot: z.string().trim().min(1).max(200),
    sortOrder: z.number().int().min(0).optional(),
    startAt: z.string().datetime().nullable().optional(),
    endAt: z.string().datetime().nullable().optional(),
    durationMinutes: z.number().int().min(5).max(1440).nullable().optional(),
    notes: z.string().trim().max(5000).nullable().optional(),
    isLocked: z.boolean().default(false),
    estimatedCost: z.number().finite().nonnegative().max(999_999_999.99).nullable().optional(),
    currency: currencySchema.nullable().optional(),
  })
  .strict()
  .refine(
    (data) =>
      (data.estimatedCost === undefined || data.estimatedCost === null) ===
      (data.currency === undefined || data.currency === null),
    { message: 'Provide both estimatedCost and currency, or omit both' },
  )
  .refine(
    (data) =>
      !data.startAt ||
      !data.endAt ||
      new Date(data.endAt).getTime() > new Date(data.startAt).getTime(),
    { message: 'Activity endAt must be after startAt' },
  );

export const updateTripActivityRequestSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
    dayId: uuidSchema.optional(),
    placeId: uuidSchema.nullable().optional(),
    titleSnapshot: z.string().trim().min(1).max(200).optional(),
    sortOrder: z.number().int().min(0).optional(),
    startAt: z.string().datetime().nullable().optional(),
    endAt: z.string().datetime().nullable().optional(),
    durationMinutes: z.number().int().min(5).max(1440).nullable().optional(),
    notes: z.string().trim().max(5000).nullable().optional(),
    isLocked: z.boolean().optional(),
    estimatedCost: z.number().finite().nonnegative().max(999_999_999.99).nullable().optional(),
    currency: currencySchema.nullable().optional(),
  })
  .strict()
  .refine(
    (data) => {
      const hasCost = data.estimatedCost !== undefined;
      const hasCur = data.currency !== undefined;
      if (hasCost !== hasCur) return false;
      if (hasCost && hasCur && (data.estimatedCost === null) !== (data.currency === null)) {
        return false;
      }
      return true;
    },
    { message: 'Provide both estimatedCost and currency together (or both null)' },
  );

export const deleteTripActivityQuerySchema = z.object({
  expectedVersion: z.coerce.number().int().min(1),
});

export const reorderTripActivitiesRequestSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
    days: z
      .array(
        z
          .object({
            dayId: uuidSchema,
            activityIds: z.array(uuidSchema),
          })
          .strict(),
      )
      .min(1),
  })
  .strict();

export const regenerateTripDayRequestSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
    interestSlugs: z.array(slugSchema).max(20).optional(),
    pace: tripPaceSchema.default('balanced'),
    transportMode: routeModeSchema.default('unknown'),
    locale: localeSchema.default('en'),
    overrideProtected: z.boolean().default(false),
  })
  .strict();

export type RecommendationRequestInput = z.infer<typeof recommendationRequestSchema>;
export type GenerateTripRequestInput = z.infer<typeof generateTripRequestSchema>;
export type CreateTripRequestInput = z.infer<typeof createTripRequestSchema>;
export type UpdateTripRequestInput = z.infer<typeof updateTripRequestSchema>;
export type AddTripDayRequestInput = z.infer<typeof addTripDayRequestSchema>;
export type CreateTripActivityRequestInput = z.infer<typeof createTripActivityRequestSchema>;
export type UpdateTripActivityRequestInput = z.infer<typeof updateTripActivityRequestSchema>;
export type ReorderTripActivitiesRequestInput = z.infer<typeof reorderTripActivitiesRequestSchema>;
export type RegenerateTripDayRequestInput = z.infer<typeof regenerateTripDayRequestSchema>;

export const createExchangeRateRequestSchema = z
  .object({
    baseCurrency: currencySchema,
    quoteCurrency: currencySchema,
    rate: z.number().finite().positive().max(1_000_000),
    source: z.string().trim().min(2).max(200),
    effectiveDate: isoDateOnlySchema,
  })
  .strict()
  .refine((data) => data.baseCurrency !== data.quoteCurrency, {
    message: 'Base and quote currencies must differ',
  });

export const tripBudgetQuerySchema = z.object({
  travelerCount: z.coerce.number().int().min(1).max(50).default(1),
  exchangeRateId: uuidSchema.optional(),
});

export const createTripExpenseRequestSchema = z
  .object({
    dayId: uuidSchema.nullable().optional(),
    activityId: uuidSchema.nullable().optional(),
    category: z.string().trim().min(1).max(64),
    description: z.string().trim().min(1).max(255),
    amount: z.number().finite().nonnegative().max(999_999_999.99),
    currency: currencySchema,
    splitType: expenseSplitTypeSchema.default('shared'),
    status: expenseStatusSchema.default('estimated'),
  })
  .strict();

export const updateTripExpenseRequestSchema = z
  .object({
    dayId: uuidSchema.nullable().optional(),
    activityId: uuidSchema.nullable().optional(),
    category: z.string().trim().min(1).max(64).optional(),
    description: z.string().trim().min(1).max(255).optional(),
    amount: z.number().finite().nonnegative().max(999_999_999.99).optional(),
    currency: currencySchema.optional(),
    splitType: expenseSplitTypeSchema.optional(),
    status: expenseStatusSchema.optional(),
  })
  .strict()
  .refine((data) => Object.values(data).some((val) => val !== undefined), {
    message: 'Provide at least one field to update',
  });

export const createShareLinkRequestSchema = z
  .object({
    expiresInDays: z.number().int().min(1).max(365).optional(),
  })
  .strict();

export type CreateExchangeRateRequestInput = z.infer<typeof createExchangeRateRequestSchema>;
export type TripBudgetQuery = z.infer<typeof tripBudgetQuerySchema>;
export type CreateTripExpenseRequestInput = z.infer<typeof createTripExpenseRequestSchema>;
export type UpdateTripExpenseRequestInput = z.infer<typeof updateTripExpenseRequestSchema>;
export type CreateShareLinkRequestInput = z.infer<typeof createShareLinkRequestSchema>;

export const createReviewRequestSchema = z
  .object({
    rating: z.number().int().min(1, 'Rating must be between 1 and 5').max(5),
    body: z.string().trim().max(5000, 'Review text is too long').nullable().optional(),
  })
  .strict();

export const listStoriesQuerySchema = paginationQuerySchema.extend({
  locale: localeSchema.optional(),
});

export const createStoryRequestSchema = z
  .object({
    locale: localeSchema,
    slug: slugSchema.optional(),
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
    summary: z.string().trim().max(500).nullable().optional(),
    body: z
      .string()
      .trim()
      .min(20, 'Story body must be at least 20 characters')
      .max(50000, 'Story body is too long'),
  })
  .strict();

export const createPlaceSubmissionRequestSchema = z
  .object({
    placeId: uuidSchema.nullable().optional(),
    suggestedName: z.string().trim().min(2).max(200),
    areaName: z.string().trim().max(200).optional(),
    notes: z.string().trim().min(5).max(5000),
    sourceUrl: safeUrlSchema.optional(),
  })
  .strict();

export const createReportRequestSchema = z
  .object({
    entityType: reportEntityTypeSchema,
    entityId: uuidSchema,
    reason: z.string().trim().min(3).max(120),
    details: z.string().trim().max(3000).nullable().optional(),
  })
  .strict();

export const moderationQueueQuerySchema = paginationQuerySchema.extend({
  status: moderationStatusSchema.optional(),
});

export const moderationDecisionRequestSchema = z
  .object({
    status: moderationStatusSchema,
    reason: z.string().trim().max(1000).nullable().optional(),
  })
  .strict();

export const reportQueueQuerySchema = paginationQuerySchema.extend({
  status: reportStatusSchema.optional(),
});

export const reportDecisionRequestSchema = z
  .object({
    status: reportStatusSchema,
    reason: z.string().trim().max(1000).nullable().optional(),
  })
  .strict();

export type CreateReviewRequestInput = z.infer<typeof createReviewRequestSchema>;
export type ListStoriesQuery = z.infer<typeof listStoriesQuerySchema>;
export type CreateStoryRequestInput = z.infer<typeof createStoryRequestSchema>;
export type CreatePlaceSubmissionRequestInput = z.infer<typeof createPlaceSubmissionRequestSchema>;
export type CreateReportRequestInput = z.infer<typeof createReportRequestSchema>;
export type ModerationQueueQuery = z.infer<typeof moderationQueueQuerySchema>;
export type ModerationDecisionRequestInput = z.infer<typeof moderationDecisionRequestSchema>;
export type ReportQueueQuery = z.infer<typeof reportQueueQuerySchema>;
export type ReportDecisionRequestInput = z.infer<typeof reportDecisionRequestSchema>;

export const adminListUsersQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().max(120).optional(),
  role: userRoleSchema.optional(),
});

export const assignUserRoleRequestSchema = z
  .object({
    role: userRoleSchema,
  })
  .strict();

export const adminListLogsQuerySchema = paginationQuerySchema.extend({
  entityType: z.string().trim().max(64).optional(),
  action: z.string().trim().max(100).optional(),
});

export const adminListMediaQuerySchema = paginationQuerySchema.extend({
  rightsStatus: rightsStatusSchema.optional(),
});

export const updateMediaRightsRequestSchema = z
  .object({
    rightsStatus: rightsStatusSchema.optional(),
    creator: z.string().trim().max(200).nullable().optional(),
    sourceUrl: safeUrlSchema.nullable().optional(),
    license: z.string().trim().max(200).nullable().optional(),
    attribution: z.string().trim().max(2000).nullable().optional(),
  })
  .strict()
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'Provide at least one field to update',
  });

export type AdminListUsersQuery = z.infer<typeof adminListUsersQuerySchema>;
export type AssignUserRoleRequestInput = z.infer<typeof assignUserRoleRequestSchema>;
export type AdminListLogsQuery = z.infer<typeof adminListLogsQuerySchema>;
export type AdminListMediaQuery = z.infer<typeof adminListMediaQuerySchema>;
export type UpdateMediaRightsRequestInput = z.infer<typeof updateMediaRightsRequestSchema>;
