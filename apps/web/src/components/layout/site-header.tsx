'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bookmark, BookOpen, CalendarRange, Compass, Home } from 'lucide-react';
import { Suspense } from 'react';
import type { Dictionary } from '@/lib/i18n';
import { localeHref, type Locale } from '@/lib/i18n/config';
import { BrandMark } from '@/components/ui/brand-mark';
import { LanguageSwitcher } from './language-switcher';

interface NavItem {
  key: 'home' | 'explore' | 'planner' | 'stories' | 'saved';
  href: string;
  label: string;
  Icon: typeof Home;
}

function useNavItems(locale: Locale, dictionary: Dictionary): NavItem[] {
  return [
    { key: 'home', href: localeHref(locale, '/'), label: dictionary.nav.home, Icon: Home },
    {
      key: 'explore',
      href: localeHref(locale, '/explore'),
      label: dictionary.nav.explore,
      Icon: Compass,
    },
    {
      key: 'planner',
      href: localeHref(locale, '/planner'),
      label: dictionary.nav.planner,
      Icon: CalendarRange,
    },
    {
      key: 'stories',
      href: localeHref(locale, '/stories'),
      label: dictionary.nav.stories,
      Icon: BookOpen,
    },
    {
      key: 'saved',
      href: localeHref(locale, '/saved'),
      label: dictionary.nav.saved,
      Icon: Bookmark,
    },
  ];
}

function isRouteActive(pathname: string, itemHref: string, locale: Locale): boolean {
  const homeHref = localeHref(locale, '/');
  if (itemHref === homeHref) {
    return pathname === homeHref;
  }
  return pathname === itemHref || pathname.startsWith(`${itemHref}/`);
}

export function SiteHeader({ locale, dictionary }: { locale: Locale; dictionary: Dictionary }) {
  const pathname = usePathname() ?? localeHref(locale, '/');
  const items = useNavItems(locale, dictionary);

  return (
    <>
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-50 rounded-sm bg-primary px-4 py-2 text-sm font-medium text-surface focus:not-sr-only"
      >
        {dictionary.meta.skipToContent}
      </a>
      <header className="sticky top-0 z-40 border-b border-border bg-background">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            href={localeHref(locale, '/')}
            className="inline-flex min-h-11 items-center gap-2.5 text-primary transition-opacity hover:opacity-90"
          >
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-primary text-surface">
              <BrandMark className="h-5 w-5" />
            </span>
            <span className="font-serif text-lg font-semibold tracking-tight sm:text-xl">
              {dictionary.brand.name}
            </span>
          </Link>

          <nav
            aria-label={dictionary.nav.primaryAria}
            className="hidden items-center gap-1 md:flex"
          >
            {items.map((item) => {
              const active = isRouteActive(pathname, item.href, locale);
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex min-h-10 items-center rounded-sm px-3 text-sm font-medium transition-colors ${
                    active ? 'bg-primary text-surface' : 'text-foreground hover:bg-surface-subtle'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <Suspense
            fallback={
              <div className="h-11 w-24 rounded-sm border border-border bg-surface" aria-hidden />
            }
          >
            <LanguageSwitcher
              currentLocale={locale}
              enLabel={dictionary.brand.switchToEn}
              kmLabel={dictionary.brand.switchToKm}
              ariaLabel={dictionary.brand.languageLabel}
            />
          </Suspense>
        </div>
      </header>
    </>
  );
}

export function MobileBottomNav({
  locale,
  dictionary,
}: {
  locale: Locale;
  dictionary: Dictionary;
}) {
  const pathname = usePathname() ?? localeHref(locale, '/');
  const items = useNavItems(locale, dictionary);

  return (
    <nav
      aria-label={dictionary.nav.mobileAria}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface md:hidden"
    >
      <ul className="grid grid-cols-5">
        {items.map((item) => {
          const active = isRouteActive(pathname, item.href, locale);
          const Icon = item.Icon;
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors ${
                  active ? 'text-primary' : 'text-muted hover:text-foreground'
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${active ? 'stroke-[2.25]' : 'stroke-[1.75]'}`}
                  aria-hidden="true"
                />
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
