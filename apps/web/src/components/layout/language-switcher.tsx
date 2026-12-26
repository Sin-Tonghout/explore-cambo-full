'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Globe } from 'lucide-react';
import type { Locale } from '@/lib/i18n/config';

export function LanguageSwitcher({
  currentLocale,
  enLabel,
  kmLabel,
  ariaLabel,
}: {
  currentLocale: Locale;
  enLabel: string;
  kmLabel: string;
  ariaLabel: string;
}) {
  const pathname = usePathname() ?? `/${currentLocale}`;
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();

  const buildTarget = (targetLocale: Locale): string => {
    const segments = pathname.split('/').filter(Boolean);
    if (segments[0] === 'en' || segments[0] === 'km') {
      segments[0] = targetLocale;
    } else {
      segments.unshift(targetLocale);
    }
    const base = `/${segments.join('/')}`;
    return queryString ? `${base}?${queryString}` : base;
  };

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex items-center gap-1 rounded-sm border border-border bg-surface p-1"
    >
      <Globe className="ml-1.5 mr-0.5 h-3.5 w-3.5 text-muted" aria-hidden="true" />
      <Link
        href={buildTarget('en')}
        hrefLang="en"
        aria-current={currentLocale === 'en' ? 'true' : undefined}
        className={`inline-flex min-h-9 min-w-10 items-center justify-center rounded-sm px-2.5 text-xs font-semibold transition-colors ${
          currentLocale === 'en'
            ? 'bg-primary text-surface'
            : 'text-foreground hover:bg-surface-subtle'
        }`}
      >
        {enLabel}
      </Link>
      <Link
        href={buildTarget('km')}
        hrefLang="km"
        lang="km"
        aria-current={currentLocale === 'km' ? 'true' : undefined}
        className={`inline-flex min-h-9 min-w-10 items-center justify-center rounded-sm px-2.5 text-xs font-semibold transition-colors ${
          currentLocale === 'km'
            ? 'bg-primary text-surface'
            : 'text-foreground hover:bg-surface-subtle'
        }`}
      >
        {kmLabel}
      </Link>
    </div>
  );
}
