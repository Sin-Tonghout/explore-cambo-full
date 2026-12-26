import Link from 'next/link';
import { ArrowRight, Globe, MapPin } from 'lucide-react';
import type { PlaceSummaryDto } from '@explore-cambo/contracts';
import type { Dictionary } from '@/lib/i18n';
import { formatLocaleDate, localeHref, type Locale } from '@/lib/i18n/config';
import { VerificationBadge } from '@/components/ui/verification-badge';

export function PlaceCard({
  place,
  locale,
  dictionary,
  returnQuery,
}: {
  place: PlaceSummaryDto;
  locale: Locale;
  dictionary: Dictionary;
  returnQuery?: string;
}) {
  const areaName = locale === 'km' ? place.area.nameKm : place.area.nameEn;
  const hrefBase = localeHref(locale, `/places/${place.slug}`);
  const href = returnQuery ? `${hrefBase}?${returnQuery}` : hrefBase;

  return (
    <Link
      href={href}
      className="group flex h-full flex-col justify-between gap-4 rounded-md border border-border bg-surface p-6 transition-colors hover:border-primary"
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <VerificationBadge status={place.verificationStatus} dictionary={dictionary} />
          {place.isTranslationFallback ? (
            <span className="inline-flex items-center gap-1 rounded-sm border border-border bg-surface-subtle px-2 py-1 text-xs font-medium text-muted">
              <Globe className="h-3 w-3" aria-hidden="true" />
              <span>{place.resolvedLocale.toUpperCase()}</span>
            </span>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <h3
            className={`text-lg font-semibold text-foreground ${
              place.resolvedLocale === 'km' ? 'font-khmer-copy' : ''
            }`}
            lang={place.resolvedLocale}
          >
            {place.name}
          </h3>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {areaName} · {dictionary.areaTypes[place.area.areaType]}
            </span>
          </p>
        </div>

        {place.shortDescription ? (
          <p
            className={`text-sm leading-relaxed text-muted ${
              place.resolvedLocale === 'km' ? 'font-khmer-copy' : ''
            }`}
            lang={place.resolvedLocale}
          >
            {place.shortDescription}
          </p>
        ) : null}

        {place.categories.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {place.categories.slice(0, 3).map((cat) => (
              <span
                key={cat.id}
                className="rounded-sm bg-surface-subtle px-2 py-0.5 text-xs text-foreground"
              >
                {locale === 'km' ? cat.nameKm : cat.nameEn}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs">
        <span className="text-muted">
          {place.lastVerifiedAt
            ? `${dictionary.common.lastVerifiedLabel}: ${formatLocaleDate(place.lastVerifiedAt, locale)}`
            : dictionary.common.notConfirmed}
        </span>
        <span className="inline-flex items-center gap-1 font-medium text-primary group-hover:underline">
          <span>{dictionary.common.viewDetails}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
