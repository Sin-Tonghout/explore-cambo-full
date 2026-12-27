'use client';

import type {
  AdminOverviewDto,
  AdminUserDto,
  AdministrativeAreaSummaryDto,
  ApiErrorResponse,
  ApiSuccessResponse,
  AuditLogDto,
  CsrfTokenDto,
  GeographyImportSummaryDto,
  Locale,
  MediaAssetDto,
  ModerationStatus,
  PlaceDetailDto,
  PlaceStatus,
  PlaceSubmissionDto,
  PlaceSummaryDto,
  ReportDto,
  ReportStatus,
  ReviewDto,
  RightsStatus,
  SourceDto,
  StoryDetailDto,
  UserRole,
  VerificationRecordDto,
  VerificationStatus,
} from '@explore-cambo/contracts';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1'
).replace(/\/$/, '');

export type AdminClientResult<T> =
  { ok: true; data: T } | { ok: false; status: number; code: string; message: string };

let csrfCache: string | null = null;

async function getCsrf(): Promise<string | null> {
  if (csrfCache) return csrfCache;
  try {
    const res = await fetch(`${API_BASE_URL}/auth/csrf`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as ApiSuccessResponse<CsrfTokenDto>;
    csrfCache = body.data.csrfToken;
    return csrfCache;
  } catch {
    return null;
  }
}

async function req<T>(
  path: string,
  options: { method?: string; body?: unknown; csrf?: boolean } = {},
): Promise<AdminClientResult<T>> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.csrf) {
    const token = await getCsrf();
    if (token) headers['x-csrf-token'] = token;
  }

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    if (res.status === 204) return { ok: true, data: undefined as T };
    const json = (await res.json().catch(() => null)) as
      ApiSuccessResponse<T> | ApiErrorResponse | null;
    if (!res.ok) {
      if (res.status === 403 && options.csrf) csrfCache = null;
      const err = json && 'error' in json ? json.error : null;
      return {
        ok: false,
        status: res.status,
        code: err?.code ?? 'ERROR',
        message: err?.message ?? `Request failed (${res.status})`,
      };
    }
    if (!json || !('data' in json)) {
      return { ok: false, status: res.status, code: 'ERROR', message: 'Invalid response' };
    }
    return { ok: true, data: json.data };
  } catch {
    return { ok: false, status: 0, code: 'OFFLINE', message: 'Unable to reach API server.' };
  }
}

export interface PlaceTranslationClientInput {
  locale: Locale;
  name: string;
  shortDescription?: string | null;
  description?: string | null;
  history?: string | null;
  accessibilityNotes?: string | null;
}

export interface CreatePlaceClientInput {
  slug: string;
  areaId: string;
  status: 'draft' | 'pending_review';
  translations: PlaceTranslationClientInput[];
}

export interface UpdatePlaceClientInput {
  slug?: string;
  areaId?: string;
  status?: PlaceStatus;
  latitude?: number | null;
  longitude?: number | null;
  translations?: PlaceTranslationClientInput[];
}

export interface CreateSourceClientInput {
  publisher: string;
  title: string;
  sourceUrl?: string | null;
  sourceType: string;
  accessedAt: string;
}

export interface CreateVerificationClientInput {
  entityType: 'place' | 'opening_hour' | 'place_cost' | 'administrative_area';
  entityId: string;
  sourceId?: string | null;
  status: VerificationStatus;
  verifiedAt?: string | null;
  notes?: string | null;
}

export const adminClient = {
  getOverview: () => req<AdminOverviewDto>('/admin/overview'),
  listAreas: () => req<AdministrativeAreaSummaryDto[]>('/areas?pageSize=100'),
  importGeography: (payload: Record<string, unknown>) =>
    req<GeographyImportSummaryDto>('/admin/geography/import', {
      method: 'POST',
      csrf: true,
      body: payload,
    }),
  listPlaces: () => req<PlaceSummaryDto[]>('/admin/places?pageSize=50'),
  getPlace: (placeId: string) =>
    req<PlaceDetailDto>(`/admin/places/${encodeURIComponent(placeId)}`),
  createPlace: (input: CreatePlaceClientInput) =>
    req<PlaceDetailDto>('/admin/places', {
      method: 'POST',
      csrf: true,
      body: input,
    }),
  updatePlace: (placeId: string, input: UpdatePlaceClientInput) =>
    req<PlaceDetailDto>(`/admin/places/${encodeURIComponent(placeId)}`, {
      method: 'PATCH',
      csrf: true,
      body: input,
    }),
  listSources: () => req<SourceDto[]>('/admin/sources'),
  createSource: (input: CreateSourceClientInput) =>
    req<SourceDto>('/admin/sources', {
      method: 'POST',
      csrf: true,
      body: input,
    }),
  createVerification: (input: CreateVerificationClientInput) =>
    req<VerificationRecordDto>('/admin/verifications', {
      method: 'POST',
      csrf: true,
      body: input,
    }),
  listPendingReviews: () =>
    req<ReviewDto[]>('/admin/moderation/reviews?status=pending&pageSize=50'),
  moderateReview: (id: string, status: ModerationStatus) =>
    req<ReviewDto>(`/admin/moderation/reviews/${encodeURIComponent(id)}`, {
      method: 'POST',
      csrf: true,
      body: { status },
    }),
  listPendingStories: () =>
    req<StoryDetailDto[]>('/admin/moderation/stories?status=pending&pageSize=50'),
  moderateStory: (id: string, status: ModerationStatus) =>
    req<StoryDetailDto>(`/admin/moderation/stories/${encodeURIComponent(id)}`, {
      method: 'POST',
      csrf: true,
      body: { status },
    }),
  listPendingSubmissions: () =>
    req<PlaceSubmissionDto[]>('/admin/moderation/submissions?status=pending&pageSize=50'),
  moderateSubmission: (id: string, status: ModerationStatus) =>
    req<PlaceSubmissionDto>(`/admin/moderation/submissions/${encodeURIComponent(id)}`, {
      method: 'POST',
      csrf: true,
      body: { status },
    }),
  listOpenReports: () => req<ReportDto[]>('/admin/moderation/reports?status=open&pageSize=50'),
  resolveReport: (id: string, status: ReportStatus) =>
    req<ReportDto>(`/admin/moderation/reports/${encodeURIComponent(id)}`, {
      method: 'POST',
      csrf: true,
      body: { status },
    }),
  listMedia: () => req<MediaAssetDto[]>('/admin/media?pageSize=50'),
  updateMediaRights: (id: string, rightsStatus: RightsStatus) =>
    req<MediaAssetDto>(`/admin/media/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      csrf: true,
      body: { rightsStatus },
    }),
  listUsers: () => req<AdminUserDto[]>('/admin/users?pageSize=50'),
  assignRole: (userId: string, role: UserRole) =>
    req<AdminUserDto>(`/admin/users/${encodeURIComponent(userId)}/roles`, {
      method: 'POST',
      csrf: true,
      body: { role },
    }),
  removeRole: (userId: string, role: UserRole) =>
    req<AdminUserDto>(`/admin/users/${encodeURIComponent(userId)}/roles/${role}`, {
      method: 'DELETE',
      csrf: true,
    }),
  listAuditLogs: () => req<AuditLogDto[]>('/admin/audit-logs?pageSize=50'),
};
