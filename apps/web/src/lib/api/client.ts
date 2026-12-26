import type {
  AdministrativeAreaDetailDto,
  AdministrativeAreaSummaryDto,
  ApiSuccessResponse,
  CategoryDto,
  InterestDto,
  Locale,
  PaginationMeta,
  PlaceDetailDto,
  PlaceSummaryDto,
} from '@explore-cambo/contracts';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:4000/api/v1'
).replace(/\/$/, '');

export type ApiFetchResult<T, M = undefined> =
  | { ok: true; data: T; meta: M }
  | { ok: false; status: number; code: 'OFFLINE' | 'NOT_FOUND' | 'ERROR'; message: string };

async function apiGet<T, M = undefined>(
  path: string,
  params?: Record<string, string | number | boolean | undefined>,
): Promise<ApiFetchResult<T, M>> {
  const url = new URL(`${API_BASE_URL}${path}`);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controller.signal,
    });

    if (res.status === 404) {
      return { ok: false, status: 404, code: 'NOT_FOUND', message: 'Resource not found' };
    }

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        code: 'ERROR',
        message: `API responded with status ${res.status}`,
      };
    }

    const body = (await res.json()) as ApiSuccessResponse<T> & { meta?: M };
    return {
      ok: true,
      data: body.data,
      meta: (body.meta ?? undefined) as M,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      code: 'OFFLINE',
      message: 'API unreachable',
    };
  } finally {
    clearTimeout(timer);
  }
}

export function fetchProvinces(): Promise<ApiFetchResult<AdministrativeAreaSummaryDto[]>> {
  return apiGet<AdministrativeAreaSummaryDto[]>('/provinces');
}

export function fetchAreas(params: {
  type?: string;
  parentId?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}): Promise<ApiFetchResult<AdministrativeAreaSummaryDto[], PaginationMeta>> {
  return apiGet<AdministrativeAreaSummaryDto[], PaginationMeta>('/areas', params);
}

export function fetchAreaById(
  areaId: string,
): Promise<ApiFetchResult<AdministrativeAreaDetailDto>> {
  return apiGet<AdministrativeAreaDetailDto>(`/areas/${encodeURIComponent(areaId)}`);
}

export function fetchAreaChildren(
  areaId: string,
): Promise<ApiFetchResult<AdministrativeAreaSummaryDto[]>> {
  return apiGet<AdministrativeAreaSummaryDto[]>(`/areas/${encodeURIComponent(areaId)}/children`);
}

export function fetchPlaces(params: {
  q?: string;
  areaId?: string;
  includeDescendants?: boolean;
  category?: string;
  interest?: string;
  bbox?: string;
  locale: Locale;
  page?: number;
  pageSize?: number;
}): Promise<ApiFetchResult<PlaceSummaryDto[], PaginationMeta>> {
  return apiGet<PlaceSummaryDto[], PaginationMeta>('/places', params);
}

export function fetchPlaceById(
  placeIdOrSlug: string,
  locale: Locale,
): Promise<ApiFetchResult<PlaceDetailDto>> {
  return apiGet<PlaceDetailDto>(`/places/${encodeURIComponent(placeIdOrSlug)}`, { locale });
}

export function fetchRelatedPlaces(
  placeIdOrSlug: string,
  locale: Locale,
): Promise<ApiFetchResult<PlaceSummaryDto[]>> {
  return apiGet<PlaceSummaryDto[]>(`/places/${encodeURIComponent(placeIdOrSlug)}/related`, {
    locale,
  });
}

export function fetchCategories(): Promise<ApiFetchResult<CategoryDto[]>> {
  return apiGet<CategoryDto[]>('/categories');
}

export function fetchInterests(): Promise<ApiFetchResult<InterestDto[]>> {
  return apiGet<InterestDto[]>('/interests');
}
