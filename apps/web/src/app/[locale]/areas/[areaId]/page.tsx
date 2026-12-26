import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, ChevronRight, MapPin } from 'lucide-react';
import { AreaCard } from '@/components/discovery/area-card';
import { PlaceCard } from '@/components/discovery/place-card';
import { EmptyState, ErrorState } from '@/components/ui/state-panel';
import { fetchAreaById, fetchAreaChildren, fetchPlaces } from '@/lib/api/client';
import { getDictionary } from '@/lib/i18n';
import { formatLocaleDate, isValidLocale, localeHref } from '@/lib/i18n/config';

export const dynamic = 'force-dynamic';

export default async function AreaDetailPage({
  params,
}: {
  params: Promise<{ locale: string; areaId: string }>;
}) {
  const { locale, areaId } = await params;
  if (!isValidLocale(locale)) notFound();
  const dictionary = getDictionary(locale);

  const areaResult = await fetchAreaById(areaId);
  if (!areaResult.ok) {
    if (areaResult.code === 'NOT_FOUND') {
      return (
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
          <EmptyState
            title={dictionary.area.notFoundTitle}
            description={dictionary.area.notFoundBody}
            action={
              <Link
                href={localeHref(locale, '/explore')}
                className="inline-flex min-h-11 items-center rounded-sm bg-primary px-4 text-sm font-medium text-surface"
              >
                {dictionary.common.backToExplore}
              </Link>
            }
          />
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <ErrorState
          title={dictionary.common.errorOfflineTitle}
          description={dictionary.common.errorOfflineDescription}
          retryHref={localeHref(locale, `/areas/${areaId}`)}
          retryLabel={dictionary.common.retry}
        />
      </div>
    );
  }

  const area = areaResult.data;
  const [childrenResult, placesResult] = await Promise.all([
    fetchAreaChildren(area.id),
    fetchPlaces({ areaId: area.id, includeDescendants: false, locale, page: 1, pageSize: 12 }),
  ]);

  const primaryName = locale === 'km' ? area.nameKm : area.nameEn;
  const secondaryName = locale === 'km' ? area.nameEn : area.nameKm;

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav aria-label={dictionary.area.breadcrumbLabel} className="text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link
              href={localeHref(locale, '/explore')}
              className="hover:text-primary hover:underline"
            >
              {dictionary.nav.explore}
            </Link>
          </li>
          {area.parent ? (
            <>
              <li aria-hidden="true">
                <ChevronRight className="h-4 w-4" />
              </li>
              <li>
                <Link
                  href={localeHref(locale, `/areas/${area.parent.id}`)}
                  className="hover:text-primary hover:underline"
                >
                  {locale === 'km' ? area.parent.nameKm : area.parent.nameEn}
                </Link>
              </li>
            </>
          ) : null}
          <li aria-hidden="true">
            <ChevronRight className="h-4 w-4" />
          </li>
          <li className="font-medium text-foreground" aria-current="page">
            {primaryName}
          </li>
        </ol>
      </nav>

      {/* Area Header */}
      <header className="space-y-4 rounded-md border border-border bg-surface p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-sm bg-primary px-3 py-1 text-xs font-semibold text-surface">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{dictionary.areaTypes[area.areaType]}</span>
          </span>
          <span className="rounded-sm bg-surface-subtle px-2.5 py-1 font-mono text-xs text-muted">
            {dictionary.common.officialCodeLabel}: {area.officialCode}
          </span>
        </div>
        <h1
          className={`text-3xl font-semibold text-primary sm:text-4xl ${
            locale === 'km' ? 'font-khmer-copy' : 'font-serif'
          }`}
          lang={locale}
        >
          {primaryName}
        </h1>
        <p
          className={`text-lg text-muted ${locale === 'en' ? 'font-khmer-copy' : ''}`}
          lang={locale === 'km' ? 'en' : 'km'}
        >
          {secondaryName}
        </p>

        <div className="pt-2">
          <Link
            href={localeHref(locale, `/explore?areaId=${area.id}&includeDescendants=true`)}
            className="inline-flex min-h-11 items-center gap-2 rounded-sm bg-primary px-5 text-sm font-semibold text-surface transition-colors hover:bg-primary-hover"
          >
            <span>{dictionary.area.exploreWithDescendants}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* Child Areas */}
      <section aria-labelledby="children-heading" className="space-y-4">
        <h2
          id="children-heading"
          className={`text-2xl font-semibold text-primary ${locale === 'km' ? '' : 'font-serif'}`}
        >
          {dictionary.area.childrenHeading}
        </h2>
        {!childrenResult.ok ? (
          <ErrorState
            title={dictionary.common.errorOfflineTitle}
            description={dictionary.common.errorOfflineDescription}
            retryHref={localeHref(locale, `/areas/${area.id}`)}
            retryLabel={dictionary.common.retry}
          />
        ) : childrenResult.data.length === 0 ? (
          <EmptyState
            title={dictionary.area.childrenEmptyTitle}
            description={dictionary.area.childrenEmptyBody}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {childrenResult.data.map((child) => (
              <AreaCard key={child.id} area={child} locale={locale} dictionary={dictionary} />
            ))}
          </div>
        )}
      </section>

      {/* Places directly in this area */}
      <section aria-labelledby="area-places-heading" className="space-y-4">
        <h2
          id="area-places-heading"
          className={`text-2xl font-semibold text-primary ${locale === 'km' ? '' : 'font-serif'}`}
        >
          {dictionary.area.placesHeading}
        </h2>
        {!placesResult.ok ? (
          <ErrorState
            title={dictionary.common.errorOfflineTitle}
            description={dictionary.common.errorOfflineDescription}
            retryHref={localeHref(locale, `/areas/${area.id}`)}
            retryLabel={dictionary.common.retry}
          />
        ) : placesResult.data.length === 0 ? (
          <EmptyState
            title={dictionary.area.placesEmptyTitle}
            description={dictionary.area.placesEmptyBody}
            action={
              <Link
                href={localeHref(locale, `/explore?areaId=${area.id}&includeDescendants=true`)}
                className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-border-strong bg-surface px-4 text-sm font-medium text-foreground hover:bg-surface-subtle"
              >
                <span>{dictionary.area.exploreWithDescendants}</span>
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {placesResult.data.map((place) => (
              <PlaceCard key={place.id} place={place} locale={locale} dictionary={dictionary} />
            ))}
          </div>
        )}
      </section>

      {/* Geography Dataset Provenance */}
      <section
        aria-labelledby="geo-source-heading"
        className="rounded-md border border-border bg-surface p-6"
      >
        <h2 id="geo-source-heading" className="text-base font-semibold text-foreground">
          {dictionary.area.sourceHeading}
        </h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs font-medium text-muted">{dictionary.area.publisherLabel}</dt>
            <dd className="mt-1 font-medium text-foreground">{area.source.publisher}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-muted">{dictionary.area.versionLabel}</dt>
            <dd className="mt-1 font-mono text-xs font-medium text-foreground">
              {area.source.versionLabel}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-muted">{dictionary.area.importedAtLabel}</dt>
            <dd className="mt-1 text-foreground">
              {formatLocaleDate(area.source.importedAt, locale)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-muted">{dictionary.area.licenseLabel}</dt>
            <dd className="mt-1 text-foreground">
              {area.source.license ?? dictionary.common.notConfirmed}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
