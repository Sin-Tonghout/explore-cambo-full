import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Globe,
  MapPin,
  Receipt,
  ShieldCheck,
} from 'lucide-react';
import { PlaceCard } from '@/components/discovery/place-card';
import {
  PlaceFavoriteButton,
  PlaceReviewsSection,
} from '@/components/community/place-community-actions';
import { PlaceMap } from '@/components/map/place-map';
import { EmptyState, ErrorState } from '@/components/ui/state-panel';
import { VerificationBadge } from '@/components/ui/verification-badge';
import { fetchPlaceById, fetchRelatedPlaces } from '@/lib/api/client';
import { getDictionary } from '@/lib/i18n';
import { formatLocaleDate, isValidLocale, localeHref } from '@/lib/i18n/config';

export const dynamic = 'force-dynamic';

export default async function PlaceDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; placeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, placeId } = await params;
  if (!isValidLocale(locale)) notFound();
  const dictionary = getDictionary(locale);
  const rawQuery = await searchParams;

  // Preserve Explore filter state for the back button
  const returnParams = new URLSearchParams();
  for (const key of ['q', 'areaId', 'includeDescendants', 'category', 'interest', 'page']) {
    const val = rawQuery[key];
    const str = Array.isArray(val) ? val[0] : val;
    if (str) returnParams.set(key, str);
  }
  const backHref = returnParams.toString()
    ? `${localeHref(locale, '/explore')}?${returnParams.toString()}`
    : localeHref(locale, '/explore');

  const [placeResult, relatedResult] = await Promise.all([
    fetchPlaceById(placeId, locale),
    fetchRelatedPlaces(placeId, locale),
  ]);

  if (!placeResult.ok) {
    if (placeResult.code === 'NOT_FOUND') {
      return (
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
          <EmptyState
            title={dictionary.place.notFoundTitle}
            description={dictionary.place.notFoundBody}
            action={
              <Link
                href={backHref}
                className="inline-flex min-h-11 items-center gap-2 rounded-sm bg-primary px-4 text-sm font-medium text-surface"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>{dictionary.common.backToExplore}</span>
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
          retryHref={localeHref(locale, `/places/${placeId}`)}
          retryLabel={dictionary.common.retry}
        />
      </div>
    );
  }

  const place = placeResult.data;

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      {/* Back link + Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href={backHref}
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{dictionary.common.backToExplore}</span>
        </Link>

        <nav
          aria-label={dictionary.place.breadcrumbLabel}
          className="text-xs text-muted sm:text-sm"
        >
          <ol className="flex flex-wrap items-center gap-1.5">
            {place.areaBreadcrumbs.map((crumb) => (
              <li key={crumb.id} className="inline-flex items-center gap-1.5">
                <Link
                  href={localeHref(locale, `/areas/${crumb.id}`)}
                  className="hover:text-primary hover:underline"
                >
                  {locale === 'km' ? crumb.nameKm : crumb.nameEn}
                </Link>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </li>
            ))}
            <li className="font-medium text-foreground" aria-current="page">
              {place.name}
            </li>
          </ol>
        </nav>
      </div>

      {/* Explicit Fallback or Stale Notices */}
      {place.isTranslationFallback ? (
        <div
          role="note"
          className="flex items-start gap-3 rounded-sm border border-estimated-border bg-estimated-bg px-4 py-3 text-sm text-estimated-fg"
        >
          <Globe className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>{dictionary.common.translationFallbackNotice}</p>
        </div>
      ) : null}

      {place.verificationStatus === 'stale' ? (
        <div
          role="note"
          className="flex items-start gap-3 rounded-sm border border-stale-border bg-stale-bg px-4 py-3 text-sm text-stale-fg"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>{dictionary.place.statusStaleNotice}</p>
        </div>
      ) : null}

      {/* Hero Header */}
      <header className="space-y-4 rounded-md border border-border bg-surface p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <VerificationBadge status={place.verificationStatus} dictionary={dictionary} />
            <span className="text-xs text-muted">
              {place.lastVerifiedAt
                ? `${dictionary.common.lastVerifiedLabel}: ${formatLocaleDate(place.lastVerifiedAt, locale)}`
                : dictionary.common.notConfirmed}
            </span>
          </div>
          <PlaceFavoriteButton placeId={place.id} locale={locale} dictionary={dictionary} />
        </div>

        <h1
          className={`text-3xl font-semibold text-primary sm:text-4xl ${
            place.resolvedLocale === 'km' ? 'font-khmer-copy' : 'font-serif'
          }`}
          lang={place.resolvedLocale}
        >
          {place.name}
        </h1>

        <p className="inline-flex items-center gap-1.5 text-sm font-medium text-muted">
          <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {locale === 'km' ? place.area.nameKm : place.area.nameEn} ·{' '}
            {dictionary.areaTypes[place.area.areaType]}
          </span>
        </p>

        {place.shortDescription ? (
          <p
            className={`max-w-3xl text-base leading-relaxed text-foreground ${
              place.resolvedLocale === 'km' ? 'font-khmer-copy' : ''
            }`}
            lang={place.resolvedLocale}
          >
            {place.shortDescription}
          </p>
        ) : null}

        {place.categories.length > 0 || place.interests.length > 0 ? (
          <div className="flex flex-wrap gap-2 pt-2">
            {place.categories.map((cat) => (
              <span
                key={cat.id}
                className="rounded-sm bg-surface-subtle px-2.5 py-1 text-xs font-medium text-foreground"
              >
                {locale === 'km' ? cat.nameKm : cat.nameEn}
              </span>
            ))}
            {place.interests.map((item) => (
              <span
                key={item.id}
                className="rounded-sm border border-border px-2.5 py-1 text-xs text-muted"
              >
                {locale === 'km' ? item.nameKm : item.nameEn}
              </span>
            ))}
          </div>
        ) : null}
      </header>

      {/* Main Content + Practical Info */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {place.description ? (
            <section className="space-y-3 rounded-md border border-border bg-surface p-6">
              <h2 className="text-lg font-semibold text-primary">
                {dictionary.place.overviewHeading}
              </h2>
              <p
                className={`whitespace-pre-line text-sm leading-relaxed text-foreground sm:text-base ${
                  place.resolvedLocale === 'km' ? 'font-khmer-copy' : ''
                }`}
                lang={place.resolvedLocale}
              >
                {place.description}
              </p>
            </section>
          ) : null}

          {place.history ? (
            <section className="space-y-3 rounded-md border border-border bg-surface p-6">
              <h2 className="text-lg font-semibold text-primary">
                {dictionary.place.historyHeading}
              </h2>
              <p
                className={`whitespace-pre-line text-sm leading-relaxed text-foreground sm:text-base ${
                  place.resolvedLocale === 'km' ? 'font-khmer-copy' : ''
                }`}
                lang={place.resolvedLocale}
              >
                {place.history}
              </p>
            </section>
          ) : null}

          <section className="space-y-3 rounded-md border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-primary">
              {dictionary.place.accessibilityHeading}
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              {place.accessibilityNotes ?? dictionary.place.noAccessibilityNote}
            </p>
          </section>

          {/* Provenance & Sources */}
          <section className="space-y-4 rounded-md border border-border bg-surface p-6">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
              <h2 className="text-lg font-semibold text-primary">
                {dictionary.place.provenanceHeading}
              </h2>
            </div>
            {place.verifications.length === 0 ? (
              <p className="text-sm text-muted">{dictionary.place.noVerifiedSourceNote}</p>
            ) : (
              <ul className="space-y-3">
                {place.verifications.map((record) => (
                  <li
                    key={record.id}
                    className="space-y-2 rounded-sm border border-border bg-background p-4 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <VerificationBadge status={record.status} dictionary={dictionary} />
                      <span className="text-xs text-muted">
                        {record.verifiedAt
                          ? `${dictionary.common.lastVerifiedLabel}: ${formatLocaleDate(record.verifiedAt, locale)}`
                          : dictionary.common.notConfirmed}
                      </span>
                    </div>
                    {record.source ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-foreground">
                          <span className="font-medium">{record.source.publisher}</span> —{' '}
                          {record.source.title}
                        </p>
                        {record.source.sourceUrl ? (
                          <a
                            href={record.source.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-primary hover:underline"
                          >
                            <span>{dictionary.place.openExternalSource}</span>
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        ) : null}
                      </div>
                    ) : null}
                    {record.notes ? <p className="text-xs text-muted">{record.notes}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <PlaceReviewsSection placeId={place.id} locale={locale} dictionary={dictionary} />
        </div>

        {/* Practical Sidebar */}
        <aside className="space-y-6">
          {/* Opening Hours */}
          <section className="space-y-3 rounded-md border border-border bg-surface p-6">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-base font-semibold text-foreground">
                {dictionary.place.openingHoursHeading}
              </h2>
            </div>
            {place.openingHours.length === 0 ? (
              <p className="text-sm text-muted">{dictionary.place.noOpeningHoursNote}</p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {place.openingHours.map((hour) => (
                  <li key={hour.id} className="flex items-center justify-between gap-2 py-2">
                    <span className="font-medium text-foreground">
                      {dictionary.weekdays[hour.weekday] ?? String(hour.weekday)}
                    </span>
                    <span className="text-muted">
                      {hour.isClosed
                        ? dictionary.common.closed
                        : hour.opensAt && hour.closesAt
                          ? `${hour.opensAt} – ${hour.closesAt}`
                          : dictionary.common.notConfirmed}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Costs */}
          <section className="space-y-3 rounded-md border border-border bg-surface p-6">
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-base font-semibold text-foreground">
                {dictionary.place.costsHeading}
              </h2>
            </div>
            {place.costs.length === 0 ? (
              <p className="text-sm text-muted">{dictionary.place.noCostsNote}</p>
            ) : (
              <ul className="space-y-3 text-sm">
                {place.costs.map((cost) => (
                  <li
                    key={cost.id}
                    className="space-y-1 rounded-sm border border-border bg-background p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium capitalize text-foreground">
                        {cost.costType}
                      </span>
                      <span className="font-mono font-semibold text-primary">
                        {cost.amount} {cost.currency}
                      </span>
                    </div>
                    <p className="text-xs text-muted">
                      {cost.isEstimate ? dictionary.common.estimated : dictionary.common.confirmed}
                      {cost.source ? ` · ${cost.source.publisher}` : ''}
                    </p>
                    {cost.notes ? <p className="text-xs text-muted">{cost.notes}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Coordinates & Map Preview */}
          <section className="space-y-3 rounded-md border border-border bg-surface p-6">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-base font-semibold text-foreground">
                {dictionary.place.locationHeading}
              </h2>
            </div>
            {place.latitude !== null && place.longitude !== null ? (
              <>
                <p className="font-mono text-sm text-foreground">
                  {place.latitude.toFixed(6)}, {place.longitude.toFixed(6)}
                </p>
                <PlaceMap
                  points={[
                    {
                      id: place.id,
                      slug: place.slug,
                      name: place.name,
                      areaLabel: locale === 'km' ? place.area.nameKm : place.area.nameEn,
                      latitude: place.latitude,
                      longitude: place.longitude,
                    },
                  ]}
                  locale={locale}
                  labels={dictionary.map}
                  compact
                />
              </>
            ) : (
              <p className="text-sm text-muted">{dictionary.place.noCoordinatesNote}</p>
            )}
          </section>
        </aside>
      </div>

      {/* Related Places */}
      <section aria-labelledby="related-heading" className="space-y-4 pt-4">
        <h2
          id="related-heading"
          className={`text-2xl font-semibold text-primary ${locale === 'km' ? '' : 'font-serif'}`}
        >
          {dictionary.place.relatedHeading}
        </h2>
        {!relatedResult.ok || relatedResult.data.length === 0 ? (
          <p className="text-sm text-muted">{dictionary.place.relatedEmptyBody}</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {relatedResult.data.map((item) => (
              <PlaceCard key={item.id} place={item} locale={locale} dictionary={dictionary} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
