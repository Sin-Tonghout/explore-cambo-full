import { z } from 'zod';
import {
  AREA_TYPES,
  CURRENCIES,
  SUPPORTED_LOCALES,
  USER_ROLES,
  VERIFICATION_STATUSES,
} from '@explore-cambo/contracts';

export const localeSchema = z.enum(SUPPORTED_LOCALES);
export const currencySchema = z.enum(CURRENCIES);
export const verificationStatusSchema = z.enum(VERIFICATION_STATUSES);
export const areaTypeSchema = z.enum(AREA_TYPES);
export const userRoleSchema = z.enum(USER_ROLES);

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
