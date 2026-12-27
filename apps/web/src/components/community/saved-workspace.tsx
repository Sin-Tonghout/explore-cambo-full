'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Bookmark, CalendarRange, LogOut, Trash2 } from 'lucide-react';
import type { AuthUserDto, FavoritePlaceDto, TripSummaryDto } from '@explore-cambo/contracts';
import type { Dictionary } from '@/lib/i18n';
import { localeHref, type Locale } from '@/lib/i18n/config';
import { communityClient } from '@/lib/api/community-client';
import { authClient, plannerClient } from '@/lib/api/planner-client';
import { AuthPanel } from '@/components/auth/auth-panel';
import { VerificationBadge } from '@/components/ui/verification-badge';

export function SavedWorkspace({ locale, dictionary }: { locale: Locale; dictionary: Dictionary }) {
  const [checked, setChecked] = useState(false);
  const [user, setUser] = useState<AuthUserDto | null>(null);
  const [favorites, setFavorites] = useState<FavoritePlaceDto[]>([]);
  const [trips, setTrips] = useState<TripSummaryDto[]>([]);

  const loadData = useCallback(async () => {
    const [favRes, tripRes] = await Promise.all([
      communityClient.listFavorites(locale),
      plannerClient.listTrips(),
    ]);
    if (favRes.ok) setFavorites(favRes.data);
    if (tripRes.ok) setTrips(tripRes.data);
  }, [locale]);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      const me = await authClient.me();
      if (!active) return;
      if (me.ok) {
        setUser(me.data);
        await loadData();
      }
      setChecked(true);
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, [loadData]);

  const handleRemoveFavorite = async (placeId: string) => {
    const res = await communityClient.removeFavorite(placeId);
    if (res.ok) {
      setFavorites((prev) => prev.filter((item) => item.placeId !== placeId));
    }
  };

  if (!checked) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-40 animate-pulse rounded-md border border-border bg-surface" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
        <header className="space-y-2 text-center">
          <h1
            className={`text-3xl font-semibold text-primary sm:text-4xl ${
              locale === 'km' ? '' : 'font-serif'
            }`}
          >
            {dictionary.community.savedTitle}
          </h1>
          <p className="mx-auto max-w-2xl text-sm text-muted">
            {dictionary.community.savedSubtitle}
          </p>
        </header>
        <AuthPanel
          dictionary={dictionary}
          onAuthenticated={async (authenticatedUser) => {
            setUser(authenticatedUser);
            await loadData();
          }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
        <div className="space-y-1.5">
          <h1
            className={`text-3xl font-semibold text-primary sm:text-4xl ${
              locale === 'km' ? '' : 'font-serif'
            }`}
          >
            {dictionary.community.savedTitle}
          </h1>
          <p className="text-sm text-muted">{dictionary.community.savedSubtitle}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted">
            {dictionary.auth.signedInAs}{' '}
            <span className="font-semibold text-foreground">{user.displayName}</span>
          </span>
          <button
            type="button"
            onClick={async () => {
              await authClient.logout();
              setUser(null);
              setFavorites([]);
              setTrips([]);
            }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground hover:bg-surface-subtle"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{dictionary.auth.signOutButton}</span>
          </button>
        </div>
      </header>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Bookmark className="h-5 w-5 text-primary" aria-hidden="true" />
          <h2 className="text-xl font-semibold text-primary">
            {dictionary.community.favoritesHeading}
          </h2>
        </div>

        {favorites.length === 0 ? (
          <div className="rounded-md border border-border bg-surface p-6 text-sm text-muted">
            <p className="font-semibold text-foreground">{dictionary.community.noFavoritesTitle}</p>
            <p className="mt-1">{dictionary.community.noFavoritesBody}</p>
            <Link
              href={localeHref(locale, '/explore')}
              className="mt-4 inline-flex min-h-10 items-center gap-1.5 rounded-sm bg-primary px-4 text-xs font-semibold text-surface"
            >
              <span>{dictionary.common.backToExplore}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {favorites.map((fav) => (
              <article
                key={fav.placeId}
                className="flex flex-col justify-between gap-4 rounded-md border border-border bg-surface p-5"
              >
                <div className="space-y-2">
                  <VerificationBadge status={fav.verificationStatus} dictionary={dictionary} />
                  <h3 className="text-base font-semibold text-foreground">{fav.name}</h3>
                  <p className="text-xs text-muted">
                    {fav.areaName} · {dictionary.areaTypes[fav.areaType]}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                  <Link
                    href={localeHref(locale, `/places/${fav.slug}`)}
                    className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    <span>{dictionary.common.viewDetails}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleRemoveFavorite(fav.placeId)}
                    className="inline-flex min-h-9 items-center gap-1 rounded-sm border border-danger-border bg-danger-bg px-2.5 text-xs font-medium text-danger-fg"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{dictionary.community.removeFavorite}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarRange className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="text-xl font-semibold text-primary">
              {dictionary.community.savedTripsHeading}
            </h2>
          </div>
          <Link
            href={localeHref(locale, '/planner')}
            className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            <span>{dictionary.community.openPlanner}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {trips.length === 0 ? (
          <p className="rounded-md border border-border bg-surface p-6 text-sm text-muted">
            {dictionary.community.noSavedTripsBody}
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {trips.map((trip) => (
              <Link
                key={trip.id}
                href={localeHref(locale, '/planner')}
                className="flex flex-col gap-1 rounded-md border border-border bg-surface p-5 transition-colors hover:border-primary"
              >
                <span className="font-semibold text-foreground">{trip.title}</span>
                <span className="text-xs text-muted">
                  {trip.dayCount} {dictionary.planner.durationDaysLabel}
                  {trip.startDate ? ` · ${trip.startDate}` : ''}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
