'use client';

import type {
  ApiErrorResponse,
  ApiSuccessResponse,
  CsrfTokenDto,
  FavoritePlaceDto,
  Locale,
  ReviewDto,
  StoryDetailDto,
  StorySummaryDto,
} from '@explore-cambo/contracts';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1'
).replace(/\/$/, '');

export type CommunityClientResult<T> =
  { ok: true; data: T } | { ok: false; status: number; code: string; message: string };

let csrfTokenCache: string | null = null;

async function getCsrf(): Promise<string | null> {
  if (csrfTokenCache) return csrfTokenCache;
  try {
    const res = await fetch(`${API_BASE_URL}/auth/csrf`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as ApiSuccessResponse<CsrfTokenDto>;
    csrfTokenCache = body.data.csrfToken;
    return csrfTokenCache;
  } catch {
    return null;
  }
}

async function req<T>(
  path: string,
  options: { method?: string; body?: unknown; csrf?: boolean } = {},
): Promise<CommunityClientResult<T>> {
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
      if (res.status === 403 && options.csrf) csrfTokenCache = null;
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

export const communityClient = {
  listFavorites: (locale: Locale) =>
    req<FavoritePlaceDto[]>(`/users/me/favorites?locale=${locale}`),
  addFavorite: (placeId: string) =>
    req<{ placeId: string; saved: true }>(`/places/${encodeURIComponent(placeId)}/favorite`, {
      method: 'POST',
      csrf: true,
    }),
  removeFavorite: (placeId: string) =>
    req<void>(`/places/${encodeURIComponent(placeId)}/favorite`, {
      method: 'DELETE',
      csrf: true,
    }),
  listApprovedReviews: (placeId: string) =>
    req<ReviewDto[]>(`/places/${encodeURIComponent(placeId)}/reviews`),
  createReview: (placeId: string, rating: number, body: string) =>
    req<ReviewDto>(`/places/${encodeURIComponent(placeId)}/reviews`, {
      method: 'POST',
      csrf: true,
      body: { rating, body: body.trim() || null },
    }),
  listApprovedStories: () => req<StorySummaryDto[]>('/stories'),
  listMyStories: () => req<StorySummaryDto[]>('/users/me/stories'),
  createStory: (input: { locale: Locale; title: string; summary?: string; body: string }) =>
    req<StoryDetailDto>('/stories', {
      method: 'POST',
      csrf: true,
      body: {
        locale: input.locale,
        title: input.title,
        summary: input.summary?.trim() || null,
        body: input.body,
      },
    }),
};
