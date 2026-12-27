'use client';

import type {
  AdministrativeAreaSummaryDto,
  ApiErrorResponse,
  ApiSuccessResponse,
  AuthUserDto,
  CsrfTokenDto,
  Currency,
  ExpenseSplitType,
  ExpenseStatus,
  Locale,
  RecommendationWarningDto,
  SharedTripViewDto,
  TripBudgetSummaryDto,
  TripDetailDto,
  TripExpenseDto,
  TripPace,
  TripShareLinkCreatedDto,
  TripShareLinkDto,
  TripSummaryDto,
} from '@explore-cambo/contracts';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1'
).replace(/\/$/, '');

export type ClientResult<T> =
  { ok: true; data: T } | { ok: false; status: number; code: string; message: string };

let cachedCsrfToken: string | null = null;

async function ensureCsrfToken(): Promise<string | null> {
  if (cachedCsrfToken) return cachedCsrfToken;
  try {
    const res = await fetch(`${API_BASE_URL}/auth/csrf`, {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as ApiSuccessResponse<CsrfTokenDto>;
    cachedCsrfToken = body.data.csrfToken;
    return cachedCsrfToken;
  } catch {
    return null;
  }
}

async function requestJson<T>(
  path: string,
  options: { method?: string; body?: unknown; csrf?: boolean } = {},
): Promise<ClientResult<T>> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (options.csrf) {
    const token = await ensureCsrfToken();
    if (token) {
      headers['x-csrf-token'] = token;
    }
  }

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      credentials: 'include',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    if (res.status === 204) {
      return { ok: true, data: undefined as T };
    }

    const parsed = (await res.json().catch(() => null)) as
      ApiSuccessResponse<T> | ApiErrorResponse | null;

    if (!res.ok) {
      if (res.status === 403 && options.csrf) {
        cachedCsrfToken = null;
      }
      const errObj = parsed && 'error' in parsed ? parsed.error : null;
      return {
        ok: false,
        status: res.status,
        code: errObj?.code ?? 'ERROR',
        message: errObj?.message ?? `Request failed (${res.status})`,
      };
    }

    if (!parsed || !('data' in parsed)) {
      return { ok: false, status: res.status, code: 'ERROR', message: 'Invalid response' };
    }

    return { ok: true, data: parsed.data };
  } catch {
    return { ok: false, status: 0, code: 'OFFLINE', message: 'Unable to reach API server.' };
  }
}

export const authClient = {
  me: () => requestJson<AuthUserDto>('/users/me'),
  login: (email: string, password: string) =>
    requestJson<AuthUserDto>('/auth/login', {
      method: 'POST',
      csrf: true,
      body: { email, password },
    }),
  register: (input: { email: string; password: string; displayName: string; username?: string }) =>
    requestJson<AuthUserDto>('/auth/register', {
      method: 'POST',
      csrf: true,
      body: input,
    }),
  logout: async () => {
    const result = await requestJson<void>('/auth/logout', { method: 'POST', csrf: true });
    cachedCsrfToken = null;
    return result;
  },
};

export const plannerClient = {
  listProvinces: () => requestJson<AdministrativeAreaSummaryDto[]>('/provinces'),
  listTrips: () => requestJson<TripSummaryDto[]>('/trips'),
  getTrip: (tripId: string) => requestJson<TripDetailDto>(`/trips/${encodeURIComponent(tripId)}`),
  createTrip: (input: {
    title: string;
    startDate?: string | null;
    durationDays: number;
    destinationAreaIds: string[];
  }) => requestJson<TripDetailDto>('/trips', { method: 'POST', csrf: true, body: input }),
  generateTrip: (input: {
    title?: string;
    areaIds: string[];
    durationDays: number;
    startDate?: string;
    travelerCount: number;
    pace: TripPace;
    locale: Locale;
  }) =>
    requestJson<{ trip: TripDetailDto; warnings: RecommendationWarningDto[] }>('/trips/generate', {
      method: 'POST',
      csrf: true,
      body: input,
    }),
  duplicateTrip: (tripId: string) =>
    requestJson<TripDetailDto>(`/trips/${encodeURIComponent(tripId)}/duplicate`, {
      method: 'POST',
      csrf: true,
    }),
  deleteTrip: (tripId: string) =>
    requestJson<void>(`/trips/${encodeURIComponent(tripId)}`, {
      method: 'DELETE',
      csrf: true,
    }),
  addActivity: (
    tripId: string,
    input: {
      expectedVersion: number;
      dayId: string;
      titleSnapshot: string;
      notes?: string | null;
      estimatedCost?: number | null;
      currency?: Currency | null;
      isLocked?: boolean;
    },
  ) =>
    requestJson<TripDetailDto>(`/trips/${encodeURIComponent(tripId)}/activities`, {
      method: 'POST',
      csrf: true,
      body: input,
    }),
  updateActivity: (
    tripId: string,
    activityId: string,
    input: {
      expectedVersion: number;
      isLocked?: boolean;
      dayId?: string;
      notes?: string | null;
    },
  ) =>
    requestJson<TripDetailDto>(
      `/trips/${encodeURIComponent(tripId)}/activities/${encodeURIComponent(activityId)}`,
      { method: 'PATCH', csrf: true, body: input },
    ),
  deleteActivity: (tripId: string, activityId: string, expectedVersion: number) =>
    requestJson<TripDetailDto>(
      `/trips/${encodeURIComponent(tripId)}/activities/${encodeURIComponent(activityId)}?expectedVersion=${expectedVersion}`,
      { method: 'DELETE', csrf: true },
    ),
  reorderActivities: (
    tripId: string,
    input: {
      expectedVersion: number;
      days: Array<{ dayId: string; activityIds: string[] }>;
    },
  ) =>
    requestJson<TripDetailDto>(`/trips/${encodeURIComponent(tripId)}/reorder`, {
      method: 'POST',
      csrf: true,
      body: input,
    }),
  regenerateDay: (
    tripId: string,
    dayId: string,
    input: { expectedVersion: number; pace: TripPace; locale: Locale },
  ) =>
    requestJson<{ trip: TripDetailDto; warnings: RecommendationWarningDto[] }>(
      `/trips/${encodeURIComponent(tripId)}/days/${encodeURIComponent(dayId)}/regenerate`,
      { method: 'POST', csrf: true, body: input },
    ),
  getBudget: (tripId: string, travelerCount: number) =>
    requestJson<TripBudgetSummaryDto>(
      `/trips/${encodeURIComponent(tripId)}/budget?travelerCount=${travelerCount}`,
    ),
  createExpense: (
    tripId: string,
    input: {
      dayId?: string | null;
      category: string;
      description: string;
      amount: number;
      currency: Currency;
      splitType: ExpenseSplitType;
      status: ExpenseStatus;
    },
  ) =>
    requestJson<TripExpenseDto>(`/trips/${encodeURIComponent(tripId)}/expenses`, {
      method: 'POST',
      csrf: true,
      body: input,
    }),
  deleteExpense: (tripId: string, expenseId: string) =>
    requestJson<void>(
      `/trips/${encodeURIComponent(tripId)}/expenses/${encodeURIComponent(expenseId)}`,
      { method: 'DELETE', csrf: true },
    ),
  listShareLinks: (tripId: string) =>
    requestJson<TripShareLinkDto[]>(`/trips/${encodeURIComponent(tripId)}/share-links`),
  createShareLink: (tripId: string, expiresInDays?: number) =>
    requestJson<TripShareLinkCreatedDto>(`/trips/${encodeURIComponent(tripId)}/share-links`, {
      method: 'POST',
      csrf: true,
      body: expiresInDays ? { expiresInDays } : {},
    }),
  revokeShareLink: (tripId: string, shareId: string) =>
    requestJson<void>(
      `/trips/${encodeURIComponent(tripId)}/share-links/${encodeURIComponent(shareId)}`,
      { method: 'DELETE', csrf: true },
    ),
  getSharedTrip: (token: string) =>
    requestJson<SharedTripViewDto>(`/shared-trips/${encodeURIComponent(token)}`),
};
