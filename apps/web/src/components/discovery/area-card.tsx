import Link from 'next/link';
import { ArrowRight, MapPin } from 'lucide-react';
import type { AdministrativeAreaSummaryDto } from '@explore-cambo/contracts';
import type { Dictionary } from '@/lib/i18n';
import { localeHref, type Locale } from '@/lib/i18n/config';

export function AreaCard({
  area,
  locale,
  dictionary,
}: {
  area: AdministrativeAreaSummaryDto;
  locale: Locale;
  dictionary: Dictionary;
}) {
  const primaryName = locale === 'km' ? area.nameKm : area.nameEn;
  const secondaryName = locale === 'km' ? area.nameEn : area.nameKm;

  return (
    <Link
      href={localeHref(locale, `/areas/${area.id}`)}
      className="group flex h-full flex-col justify-between gap-4 rounded-md border border-border bg-surface p-5 transition-colors hover:border-primary"
    >
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-sm bg-surface-subtle px-2.5 py-1 text-xs font-medium text-primary">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{dictionary.areaTypes[area.areaType]}</span>
          </span>
          <span className="font-mono text-xs text-muted">
            {dictionary.common.officialCodeLabel}: {area.officialCode}
          </span>
        </div>
        <h3
          className={`text-lg font-semibold text-foreground ${locale === 'km' ? 'font-khmer-copy' : ''}`}
          lang={locale}
        >
          {primaryName}
        </h3>
        <p
          className={`text-sm text-muted ${locale === 'en' ? 'font-khmer-copy' : ''}`}
          lang={locale === 'km' ? 'en' : 'km'}
        >
          {secondaryName}
        </p>
      </div>
      <div className="inline-flex items-center gap-1.5 text-sm font-medium text-primary group-hover:underline">
        <span>{dictionary.common.viewDetails}</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </div>
    </Link>
  );
}
