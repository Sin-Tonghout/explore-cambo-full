import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Lock } from 'lucide-react';
import { EmptyState, ErrorState } from '@/components/ui/state-panel';
import { getDictionary } from '@/lib/i18n';
import { isValidLocale, localeHref } from '@/lib/i18n/config';
import type { ApiSuccessResponse, SharedTripViewDto } from '@explore-cambo/contracts';

export const dynamic = 'force-dynamic';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:4000/api/v1'
).replace(/\/$/, '');

export default async function SharedTripPage({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}) {
  const { locale, token } = await params;
  if (!isValidLocale(locale)) notFound();
  const dictionary = getDictionary(locale);

  let shared: SharedTripViewDto | null = null;
  let status: 'ok' | 'not_found' | 'offline' = 'ok';

  try {
    const res = await fetch(`${API_BASE_URL}/shared-trips/${encodeURIComponent(token)}`, {
      cache: 'no-store',
    });
    if (res.status === 404) {
      status = 'not_found';
    } else if (!res.ok) {
      status = 'offline';
    } else {
      const body = (await res.json()) as ApiSuccessResponse<SharedTripViewDto>;
      shared = body.data;
    }
  } catch {
    status = 'offline';
  }

  if (status === 'not_found' || !shared) {
    if (status === 'offline') {
      return (
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
          <ErrorState
            title={dictionary.common.errorOfflineTitle}
            description={dictionary.common.errorOfflineDescription}
            retryHref={localeHref(locale, `/shared/${token}`)}
            retryLabel={dictionary.common.retry}
          />
        </div>
      );
    }
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <EmptyState
          title={dictionary.planner.shareHeading}
          description={dictionary.planner.noShareLinksNote}
          action={
            <Link
              href={localeHref(locale, '/explore')}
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
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <header className="space-y-3 rounded-md border border-border bg-surface p-6">
        <span className="inline-flex items-center gap-1.5 rounded-sm bg-surface-subtle px-2.5 py-1 text-xs font-medium text-primary">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{dictionary.planner.shareHeading}</span>
        </span>
        <h1 className="font-serif text-3xl font-semibold text-primary">{shared.title}</h1>
        {shared.startDate ? (
          <p className="text-sm text-muted">
            {dictionary.planner.startDateLabel}: {shared.startDate}
          </p>
        ) : null}
      </header>

      <div className="space-y-4">
        {shared.days.map((day) => (
          <section
            key={day.id}
            className="space-y-3 rounded-md border border-border bg-surface p-5"
          >
            <h2 className="text-lg font-semibold text-primary">
              {dictionary.planner.dayLabel} {day.dayNumber}
              {day.date ? (
                <span className="ml-2 text-sm font-normal text-muted">({day.date})</span>
              ) : null}
            </h2>
            {day.activities.length === 0 ? (
              <p className="text-sm text-muted">{dictionary.planner.noActivitiesTitle}</p>
            ) : (
              <ol className="space-y-2">
                {day.activities.map((activity) => (
                  <li
                    key={activity.id}
                    className="rounded-sm border border-border bg-background p-3 text-sm"
                  >
                    <p className="font-semibold text-foreground">{activity.titleSnapshot}</p>
                    {activity.estimatedCost && activity.currency ? (
                      <p className="mt-1 font-mono text-xs text-muted">
                        {activity.estimatedCost} {activity.currency}
                      </p>
                    ) : null}
                    {activity.notes ? (
                      <p className="mt-1 text-xs text-muted">{activity.notes}</p>
                    ) : null}
                  </li>
                ))}
              </ol>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
