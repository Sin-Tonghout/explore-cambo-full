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
