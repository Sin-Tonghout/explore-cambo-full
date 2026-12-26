import Link from 'next/link';
import type { Dictionary } from '@/lib/i18n';
import { localeHref, type Locale } from '@/lib/i18n/config';
import { BrandMark } from '@/components/ui/brand-mark';

export function SiteFooter({ locale, dictionary }: { locale: Locale; dictionary: Dictionary }) {
  return (
    <footer className="mt-16 border-t border-border bg-night-950 pb-24 text-ivory-50 md:pb-12">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-3 lg:px-8">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-sm bg-night-900 text-accent">
              <BrandMark className="h-5 w-5" />
            </span>
            <span className="font-serif text-lg font-semibold tracking-tight">
              {dictionary.brand.name}
            </span>
          </div>
          <p className="text-sm leading-relaxed text-ivory-50/80">
            {dictionary.footer.description}
          </p>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-accent">
            {dictionary.footer.discoverHeading}
          </h2>
          <ul className="space-y-2 text-sm text-ivory-50/85">
            <li>
              <Link
                href={localeHref(locale, '/')}
                className="inline-flex min-h-8 items-center hover:text-ivory-50 hover:underline"
              >
                {dictionary.nav.home}
              </Link>
            </li>
            <li>
              <Link
                href={localeHref(locale, '/explore')}
                className="inline-flex min-h-8 items-center hover:text-ivory-50 hover:underline"
              >
                {dictionary.nav.explore}
              </Link>
            </li>
            <li>
              <Link
                href={localeHref(locale, '/planner')}
                className="inline-flex min-h-8 items-center hover:text-ivory-50 hover:underline"
              >
                {dictionary.nav.planner}
              </Link>
            </li>
            <li>
              <Link
                href={localeHref(locale, '/stories')}
                className="inline-flex min-h-8 items-center hover:text-ivory-50 hover:underline"
              >
                {dictionary.nav.stories}
              </Link>
            </li>
          </ul>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-accent">
            {dictionary.footer.trustHeading}
          </h2>
          <p className="text-xs leading-relaxed text-ivory-50/80">
            {dictionary.footer.dataSourceNote}
          </p>
          <p className="text-xs leading-relaxed text-ivory-50/80">
            {dictionary.footer.transparencyNote}
          </p>
        </div>
      </div>

      <div className="border-t border-night-900">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-ivory-50/75 sm:px-6 lg:px-8">
          <p>
            © {new Date().getUTCFullYear()} {dictionary.footer.copyright}
          </p>
          <div className="flex items-center gap-4">
            <Link href={localeHref('en', '/')} hrefLang="en" className="hover:underline">
              English
            </Link>
            <Link href={localeHref('km', '/')} hrefLang="km" lang="km" className="hover:underline">
              ភាសាខ្មែរ
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
