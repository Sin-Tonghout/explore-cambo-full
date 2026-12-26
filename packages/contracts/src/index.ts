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
