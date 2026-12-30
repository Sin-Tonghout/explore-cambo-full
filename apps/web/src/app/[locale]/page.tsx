import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, CalendarRange, MapPin, Search, ShieldCheck } from 'lucide-react';
import { AreaCard } from '@/components/discovery/area-card';
import { HeroPhotoStack } from '@/components/discovery/hero-photo-stack';
import { EmptyState, ErrorState } from '@/components/ui/state-panel';
import { fetchProvinces } from '@/lib/api/client';
import { getDictionary } from '@/lib/i18n';
import { isValidLocale, localeHref } from '@/lib/i18n/config';

export const dynamic = 'force-dynamic';

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isValidLocale(locale)) notFound();
  const dictionary = getDictionary(locale);
  const provincesResult = await fetchProvinces();

  return (
    <div>
      {/* Editorial Hero (solid brand surface, no decorative gradients) */}
      <section aria-labelledby="home-hero-heading" className="bg-primary text-ivory-50">
        <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid lg:grid-cols-[3fr_2fr] lg:items-center lg:px-8 lg:py-24">
          <HeroPhotoStack locale={locale} />
          <div className="max-w-3xl space-y-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-accent">
              {dictionary.home.eyebrow}
            </p>
            <h1
              id="home-hero-heading"
              className={`text-3xl font-semibold leading-tight sm:text-5xl ${
                locale === 'km' ? 'font-khmer-copy leading-snug' : 'font-serif'
              }`}
            >
              {dictionary.home.heroTitle}
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-ivory-50/90 sm:text-lg">
              {dictionary.home.heroSubtitle}
            </p>

            {/* Primary Search Form */}
            <form
              action={localeHref(locale, '/explore')}
              method="GET"
              role="search"
              className="flex flex-col gap-3 pt-2 sm:flex-row"
            >
              <label htmlFor="home-search-input" className="sr-only">
                {dictionary.explore.searchLabel}
              </label>
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  id="home-search-input"
                  name="q"
                  type="search"
                  placeholder={dictionary.common.searchPlaceholder}
                  className="min-h-12 w-full rounded-sm border border-transparent bg-surface pl-10 pr-4 text-sm text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                />
              </div>
              <button
                type="submit"
                className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-sm bg-accent px-6 text-sm font-semibold text-night-950 transition-opacity hover:opacity-90"
              >
                <span>{dictionary.common.search}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href={localeHref(locale, '/explore')}
                className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-ivory-50/40 bg-night-900 px-5 text-sm font-medium text-ivory-50 transition-colors hover:bg-primary-hover"
              >
                <span>{dictionary.home.primaryCta}</span>
              </Link>
              <Link
                href={localeHref(locale, '/planner')}
                className="inline-flex min-h-11 items-center gap-2 rounded-sm px-4 text-sm font-medium text-ivory-50 underline-offset-4 hover:underline"
              >
                <CalendarRange className="h-4 w-4" aria-hidden="true" />
                <span>{dictionary.home.secondaryCta}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Trust Pillars */}
      <section
        aria-labelledby="pillars-heading"
        className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8"
      >
        <h2
          id="pillars-heading"
          className={`mb-8 text-2xl font-semibold text-primary ${
            locale === 'km' ? '' : 'font-serif'
          }`}
        >
          {dictionary.home.pillarsHeading}
        </h2>
        <div className="grid gap-5 md:grid-cols-3">
          <article className="rounded-md border border-border bg-surface p-6">
            <MapPin className="mb-3 h-5 w-5 text-primary" aria-hidden="true" />
            <h3 className="text-base font-semibold text-foreground">
              {dictionary.home.pillarGeographyTitle}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {dictionary.home.pillarGeographyBody}
            </p>
          </article>
          <article className="rounded-md border border-border bg-surface p-6">
            <ShieldCheck className="mb-3 h-5 w-5 text-primary" aria-hidden="true" />
            <h3 className="text-base font-semibold text-foreground">
              {dictionary.home.pillarTrustTitle}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {dictionary.home.pillarTrustBody}
            </p>
          </article>
          <article className="rounded-md border border-border bg-surface p-6">
            <CalendarRange className="mb-3 h-5 w-5 text-primary" aria-hidden="true" />
            <h3 className="text-base font-semibold text-foreground">
              {dictionary.home.pillarPlannerTitle}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {dictionary.home.pillarPlannerBody}
            </p>
          </article>
        </div>
      </section>

      {/* Live Official Provinces / Capitals */}
      <section
        aria-labelledby="regions-heading"
        className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8"
      >
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <h2
              id="regions-heading"
              className={`text-2xl font-semibold text-primary ${
                locale === 'km' ? '' : 'font-serif'
              }`}
            >
              {dictionary.home.regionsHeading}
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-muted">
              {dictionary.home.regionsSubtitle}
            </p>
          </div>
          <Link
            href={localeHref(locale, '/explore')}
            className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            <span>{dictionary.nav.explore}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {!provincesResult.ok ? (
          <ErrorState
            title={
              provincesResult.code === 'OFFLINE'
                ? dictionary.common.errorOfflineTitle
                : dictionary.common.errorUnexpectedTitle
            }
            description={
              provincesResult.code === 'OFFLINE'
                ? dictionary.common.errorOfflineDescription
                : dictionary.common.errorUnexpectedDescription
            }
            retryHref={localeHref(locale, '/')}
            retryLabel={dictionary.common.retry}
          />
        ) : provincesResult.data.length === 0 ? (
          <EmptyState
            title={dictionary.home.regionsEmptyTitle}
            description={dictionary.home.regionsEmptyBody}
            action={
              <Link
                href={localeHref(locale, '/explore')}
                className="inline-flex min-h-11 items-center gap-2 rounded-sm bg-primary px-4 text-sm font-medium text-surface transition-colors hover:bg-primary-hover"
              >
                <span>{dictionary.home.primaryCta}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {provincesResult.data.map((area) => (
              <AreaCard key={area.id} area={area} locale={locale} dictionary={dictionary} />
            ))}
          </div>
        )}
      </section>

      {/* Planner Entry Band */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-lg border border-border bg-surface p-8 sm:p-10">
          <div className="max-w-2xl space-y-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-accent-text">
              {dictionary.home.plannerBandEyebrow}
            </p>
            <h2
              className={`text-2xl font-semibold text-primary sm:text-3xl ${
                locale === 'km' ? '' : 'font-serif'
              }`}
            >
              {dictionary.home.plannerBandTitle}
            </h2>
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              {dictionary.home.plannerBandBody}
            </p>
            <div className="pt-2">
              <Link
                href={localeHref(locale, '/explore')}
                className="inline-flex min-h-11 items-center gap-2 rounded-sm bg-primary px-5 text-sm font-semibold text-surface transition-colors hover:bg-primary-hover"
              >
                <span>{dictionary.home.plannerBandCta}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
