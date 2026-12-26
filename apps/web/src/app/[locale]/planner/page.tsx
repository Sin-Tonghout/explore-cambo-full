import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, CalendarRange } from 'lucide-react';
import { EmptyState } from '@/components/ui/state-panel';
import { getDictionary } from '@/lib/i18n';
import { isValidLocale, localeHref } from '@/lib/i18n/config';

export default async function PlannerPlaceholderPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isValidLocale(locale)) notFound();
  const dictionary = getDictionary(locale);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
      <div className="space-y-2">
        <span className="inline-flex items-center gap-1.5 rounded-sm border border-estimated-border bg-estimated-bg px-2.5 py-1 text-xs font-medium text-estimated-fg">
          <CalendarRange className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{dictionary.comingSoon.phaseLabel}</span>
        </span>
        <h1
          className={`text-3xl font-semibold text-primary ${locale === 'km' ? '' : 'font-serif'}`}
        >
          {dictionary.comingSoon.plannerTitle}
        </h1>
      </div>
      <EmptyState
        title={dictionary.comingSoon.plannerTitle}
        description={dictionary.comingSoon.plannerBody}
        action={
          <Link
            href={localeHref(locale, '/explore')}
            className="inline-flex min-h-11 items-center gap-2 rounded-sm bg-primary px-5 text-sm font-semibold text-surface hover:bg-primary-hover"
          >
            <span>{dictionary.comingSoon.returnAction}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        }
      />
    </div>
  );
}
