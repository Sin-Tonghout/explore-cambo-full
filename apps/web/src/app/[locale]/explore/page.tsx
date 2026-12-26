import Link from 'next/link';
import { notFound } from 'next/navigation';
import { List, Map as MapIcon, Search, SlidersHorizontal, X } from 'lucide-react';
import { PlaceCard } from '@/components/discovery/place-card';
import { PlaceMap } from '@/components/map/place-map';
import { EmptyState, ErrorState } from '@/components/ui/state-panel';
import { fetchCategories, fetchInterests, fetchPlaces, fetchProvinces } from '@/lib/api/client';
import { getDictionary } from '@/lib/i18n';
import { isValidLocale, localeHref } from '@/lib/i18n/config';

export const dynamic = 'force-dynamic';

type RawSearchParams = Record<string, string | string[] | undefined>;

function readString(params: RawSearchParams, key: string): string {
  const value = params[key];
  if (Array.isArray(value)) return value[0]?.trim() ?? '';
  return value?.trim() ?? '';
}

function buildExploreHref(
  locale: string,
  state: {
    q?: string;
    areaId?: string;
    includeDescendants?: boolean;
    category?: string;
    interest?: string;
    bbox?: string;
    view?: 'list' | 'map';
    page?: number;
  },
): string {
  const qs = new URLSearchParams();
  if (state.q) qs.set('q', state.q);
  if (state.areaId) qs.set('areaId', state.areaId);
  if (state.areaId && state.includeDescendants) qs.set('includeDescendants', 'true');
  if (state.category) qs.set('category', state.category);
  if (state.interest) qs.set('interest', state.interest);
  if (state.bbox) qs.set('bbox', state.bbox);
  if (state.view === 'map') qs.set('view', 'map');
  if (state.page && state.page > 1) qs.set('page', String(state.page));
  const query = qs.toString();
  return query ? `/${locale}/explore?${query}` : `/${locale}/explore`;
}

export default async function ExplorePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const { locale } = await params;
  if (!isValidLocale(locale)) notFound();
  const dictionary = getDictionary(locale);
  const raw = await searchParams;

  const q = readString(raw, 'q');
  const areaId = readString(raw, 'areaId');
  const includeDescendants = readString(raw, 'includeDescendants') === 'true';
  const category = readString(raw, 'category');
  const interest = readString(raw, 'interest');
  const bbox = readString(raw, 'bbox');
  const view: 'list' | 'map' = readString(raw, 'view') === 'map' ? 'map' : 'list';
  const parsedPage = Number.parseInt(readString(raw, 'page'), 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const pageSize = 12;

  const [placesResult, provincesResult, categoriesResult, interestsResult] = await Promise.all([
    fetchPlaces({
      q: q || undefined,
      areaId: areaId || undefined,
      includeDescendants: areaId ? includeDescendants : false,
      category: category || undefined,
      interest: interest || undefined,
      bbox: bbox || undefined,
      locale,
      page,
      pageSize,
    }),
    fetchProvinces(),
    fetchCategories(),
    fetchInterests(),
  ]);

  const provinces = provincesResult.ok ? provincesResult.data : [];
  const categories = categoriesResult.ok ? categoriesResult.data : [];
  const interests = interestsResult.ok ? interestsResult.data : [];

  const currentState = { q, areaId, includeDescendants, category, interest, bbox, view, page };
  const returnQuery = new URLSearchParams();
  if (q) returnQuery.set('q', q);
  if (areaId) returnQuery.set('areaId', areaId);
  if (areaId && includeDescendants) returnQuery.set('includeDescendants', 'true');
  if (category) returnQuery.set('category', category);
  if (interest) returnQuery.set('interest', interest);
  if (bbox) returnQuery.set('bbox', bbox);
  if (view === 'map') returnQuery.set('view', 'map');
  if (page > 1) returnQuery.set('page', String(page));
  const returnQueryStr = returnQuery.toString();

  // Build visible active filter chips
  const chips: Array<{ key: string; label: string; removeHref: string }> = [];
  if (q) {
    chips.push({
      key: 'q',
      label: `${dictionary.explore.searchLabel}: "${q}"`,
      removeHref: buildExploreHref(locale, { ...currentState, q: '', page: 1 }),
    });
  }
  if (areaId) {
    const matched = provinces.find((p) => p.id === areaId);
    const areaLabel = matched
      ? locale === 'km'
        ? matched.nameKm
        : matched.nameEn
      : areaId.slice(0, 8);
    chips.push({
      key: 'areaId',
      label: `${dictionary.explore.areaLabel}: ${areaLabel}`,
      removeHref: buildExploreHref(locale, {
        ...currentState,
        areaId: '',
        includeDescendants: false,
        page: 1,
      }),
    });
    if (includeDescendants) {
      chips.push({
        key: 'includeDescendants',
        label: dictionary.explore.includeDescendantsLabel,
        removeHref: buildExploreHref(locale, {
          ...currentState,
          includeDescendants: false,
          page: 1,
        }),
      });
    }
  }
  if (category) {
    const matched = categories.find((c) => c.slug === category);
    chips.push({
      key: 'category',
      label: `${dictionary.explore.categoryLabel}: ${
        matched ? (locale === 'km' ? matched.nameKm : matched.nameEn) : category
      }`,
      removeHref: buildExploreHref(locale, { ...currentState, category: '', page: 1 }),
    });
  }
  if (interest) {
    const matched = interests.find((i) => i.slug === interest);
    chips.push({
      key: 'interest',
      label: `${dictionary.explore.interestLabel}: ${
        matched ? (locale === 'km' ? matched.nameKm : matched.nameEn) : interest
      }`,
      removeHref: buildExploreHref(locale, { ...currentState, interest: '', page: 1 }),
    });
  }
  if (bbox) {
    chips.push({
      key: 'bbox',
      label: `${dictionary.explore.bboxFilterLabel}: ${bbox}`,
      removeHref: buildExploreHref(locale, { ...currentState, bbox: '', page: 1 }),
    });
  }

  const total = placesResult.ok ? placesResult.meta.total : 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const resultLabel =
    total === 1
      ? dictionary.explore.resultsSingular
      : dictionary.explore.resultsPlural.replace('{count}', String(total));

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <header className="space-y-2">
        <h1
          className={`text-3xl font-semibold text-primary sm:text-4xl ${
            locale === 'km' ? '' : 'font-serif'
          }`}
        >
          {dictionary.explore.title}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-muted sm:text-base">
          {dictionary.explore.subtitle}
        </p>
      </header>

      {/* Filter Form */}
      <form
        method="GET"
        action={localeHref(locale, '/explore')}
        className="space-y-5 rounded-md border border-border bg-surface p-5 sm:p-6"
      >
        {view === 'map' ? <input type="hidden" name="view" value="map" /> : null}
        {bbox ? <input type="hidden" name="bbox" value={bbox} /> : null}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <label htmlFor="explore-q" className="block text-xs font-semibold text-foreground">
              {dictionary.explore.searchLabel}
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="explore-q"
                name="q"
                type="search"
                defaultValue={q}
                placeholder={dictionary.common.searchPlaceholder}
                className="min-h-11 w-full rounded-sm border border-border-strong bg-surface pl-9 pr-3 text-sm text-foreground placeholder:text-muted"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="explore-area" className="block text-xs font-semibold text-foreground">
              {dictionary.explore.areaLabel}
            </label>
            <select
              id="explore-area"
              name="areaId"
              defaultValue={areaId}
              className="min-h-11 w-full rounded-sm border border-border-strong bg-surface px-3 text-sm text-foreground"
            >
              <option value="">{dictionary.explore.allAreas}</option>
              {provinces.map((area) => (
                <option key={area.id} value={area.id}>
                  {locale === 'km' ? area.nameKm : area.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="explore-category"
              className="block text-xs font-semibold text-foreground"
            >
              {dictionary.explore.categoryLabel}
            </label>
            <select
              id="explore-category"
              name="category"
              defaultValue={category}
              className="min-h-11 w-full rounded-sm border border-border-strong bg-surface px-3 text-sm text-foreground"
            >
              <option value="">{dictionary.explore.allCategories}</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {locale === 'km' ? cat.nameKm : cat.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="explore-interest"
              className="block text-xs font-semibold text-foreground"
            >
              {dictionary.explore.interestLabel}
            </label>
            <select
              id="explore-interest"
              name="interest"
              defaultValue={interest}
              className="min-h-11 w-full rounded-sm border border-border-strong bg-surface px-3 text-sm text-foreground"
            >
              <option value="">{dictionary.explore.allInterests}</option>
              {interests.map((item) => (
                <option key={item.id} value={item.slug}>
                  {locale === 'km' ? item.nameKm : item.nameEn}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-foreground">
            <input
              type="checkbox"
              name="includeDescendants"
              value="true"
              defaultChecked={includeDescendants}
              className="h-4 w-4 rounded-sm accent-primary"
            />
            <span>{dictionary.explore.includeDescendantsLabel}</span>
          </label>

          <div className="flex flex-wrap items-center gap-3">
            {chips.length > 0 ? (
              <Link
                href={localeHref(locale, '/explore')}
                className="inline-flex min-h-11 items-center rounded-sm border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface-subtle"
              >
                {dictionary.common.clearAll}
              </Link>
            ) : null}
            <button
              type="submit"
              className="inline-flex min-h-11 items-center gap-2 rounded-sm bg-primary px-5 text-sm font-semibold text-surface transition-colors hover:bg-primary-hover"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>{dictionary.common.applyFilters}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Active Filter Chips & Result Count */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          className="flex flex-wrap items-center gap-2"
          aria-label={dictionary.explore.activeFiltersHeading}
        >
          {chips.length === 0 ? (
            <span className="text-xs text-muted">{dictionary.explore.noActiveFilters}</span>
          ) : (
            chips.map((chip) => (
              <Link
                key={chip.key}
                href={chip.removeHref}
                aria-label={`${dictionary.explore.removeFilterPrefix}: ${chip.label}`}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-sm border border-border-strong bg-surface px-3 text-xs font-medium text-foreground hover:border-primary"
              >
                <span>{chip.label}</span>
                <X className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
              </Link>
            ))
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {placesResult.ok ? (
            <p className="text-sm font-medium text-foreground" aria-live="polite">
              {resultLabel}
            </p>
          ) : null}

          <div
            role="group"
            aria-label={dictionary.explore.viewModeLabel}
            className="inline-flex rounded-sm border border-border bg-surface p-1"
          >
            <Link
              href={buildExploreHref(locale, { ...currentState, view: 'list' })}
              aria-current={view === 'list' ? 'true' : undefined}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-sm px-3 text-xs font-semibold transition-colors ${
                view === 'list'
                  ? 'bg-primary text-surface'
                  : 'text-foreground hover:bg-surface-subtle'
              }`}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{dictionary.explore.listView}</span>
            </Link>
            <Link
              href={buildExploreHref(locale, { ...currentState, view: 'map' })}
              aria-current={view === 'map' ? 'true' : undefined}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-sm px-3 text-xs font-semibold transition-colors ${
                view === 'map'
                  ? 'bg-primary text-surface'
                  : 'text-foreground hover:bg-surface-subtle'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{dictionary.explore.mapView}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Results / Empty / Error */}
      {!placesResult.ok ? (
        <ErrorState
          title={
            placesResult.code === 'OFFLINE'
              ? dictionary.common.errorOfflineTitle
              : dictionary.common.errorUnexpectedTitle
          }
          description={
            placesResult.code === 'OFFLINE'
              ? dictionary.common.errorOfflineDescription
              : dictionary.common.errorUnexpectedDescription
          }
          retryHref={buildExploreHref(locale, currentState)}
          retryLabel={dictionary.common.retry}
        />
      ) : placesResult.data.length === 0 ? (
        <EmptyState
          title={dictionary.explore.emptyTitle}
          description={dictionary.explore.emptyBody}
          action={
            <>
              {areaId && !includeDescendants ? (
                <Link
                  href={buildExploreHref(locale, {
                    ...currentState,
                    includeDescendants: true,
                    page: 1,
                  })}
                  className="inline-flex min-h-11 items-center rounded-sm bg-primary px-4 text-sm font-medium text-surface hover:bg-primary-hover"
                >
                  {dictionary.explore.expandScopeAction}
                </Link>
              ) : null}
              {chips.length > 0 ? (
                <Link
                  href={localeHref(locale, '/explore')}
                  className="inline-flex min-h-11 items-center rounded-sm border border-border-strong bg-surface px-4 text-sm font-medium text-foreground hover:bg-surface-subtle"
                >
                  {dictionary.common.clearAll}
                </Link>
              ) : (
                <Link
                  href={localeHref(locale, '/')}
                  className="inline-flex min-h-11 items-center rounded-sm border border-border-strong bg-surface px-4 text-sm font-medium text-foreground hover:bg-surface-subtle"
                >
                  {dictionary.explore.browseProvincesAction}
                </Link>
              )}
            </>
          }
        />
      ) : (
        <>
          {view === 'map' ? (
            <PlaceMap
              points={placesResult.data.map((place) => ({
                id: place.id,
                slug: place.slug,
                name: place.name,
                areaLabel: locale === 'km' ? place.area.nameKm : place.area.nameEn,
                latitude: place.latitude,
                longitude: place.longitude,
              }))}
              locale={locale}
              labels={dictionary.map}
              returnQuery={returnQueryStr || undefined}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {placesResult.data.map((place) => (
                <PlaceCard
                  key={place.id}
                  place={place}
                  locale={locale}
                  dictionary={dictionary}
                  returnQuery={returnQueryStr || undefined}
                />
              ))}
            </div>
          )}

          {totalPages > 1 ? (
            <nav
              aria-label="Pagination"
              className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6"
            >
              <span className="text-sm text-muted">
                {dictionary.common.pageStatus
                  .replace('{page}', String(page))
                  .replace('{totalPages}', String(totalPages))}
              </span>
              <div className="flex items-center gap-3">
                {page > 1 ? (
                  <Link
                    href={buildExploreHref(locale, { ...currentState, page: page - 1 })}
                    className="inline-flex min-h-11 items-center rounded-sm border border-border-strong bg-surface px-4 text-sm font-medium text-foreground hover:bg-surface-subtle"
                  >
                    {dictionary.common.previousPage}
                  </Link>
                ) : (
                  <span className="inline-flex min-h-11 cursor-not-allowed items-center rounded-sm border border-border bg-surface-subtle px-4 text-sm font-medium text-muted">
                    {dictionary.common.previousPage}
                  </span>
                )}
                {placesResult.meta.hasMore ? (
                  <Link
                    href={buildExploreHref(locale, { ...currentState, page: page + 1 })}
                    className="inline-flex min-h-11 items-center rounded-sm bg-primary px-4 text-sm font-medium text-surface hover:bg-primary-hover"
                  >
                    {dictionary.common.nextPage}
                  </Link>
                ) : (
                  <span className="inline-flex min-h-11 cursor-not-allowed items-center rounded-sm border border-border bg-surface-subtle px-4 text-sm font-medium text-muted">
                    {dictionary.common.nextPage}
                  </span>
                )}
              </div>
            </nav>
          ) : null}
        </>
      )}
    </div>
  );
}
