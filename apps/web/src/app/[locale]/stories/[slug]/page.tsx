import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Users } from 'lucide-react';
import type { ApiSuccessResponse, StoryDetailDto } from '@explore-cambo/contracts';
import { EmptyState } from '@/components/ui/state-panel';
import { getDictionary } from '@/lib/i18n';
import { formatLocaleDate, isValidLocale, localeHref } from '@/lib/i18n/config';

export const dynamic = 'force-dynamic';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:4000/api/v1'
).replace(/\/$/, '');

export default async function StoryDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isValidLocale(locale)) notFound();
  const dictionary = getDictionary(locale);

  let story: StoryDetailDto | null = null;
  try {
    const res = await fetch(`${API_BASE_URL}/stories/${encodeURIComponent(slug)}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const body = (await res.json()) as ApiSuccessResponse<StoryDetailDto>;
      story = body.data;
    }
  } catch {
    story = null;
  }

  if (!story) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <EmptyState
          title={dictionary.community.storyNotFoundTitle}
          description={dictionary.community.storyNotFoundBody}
          action={
            <Link
              href={localeHref(locale, '/stories')}
              className="inline-flex min-h-11 items-center gap-2 rounded-sm bg-primary px-4 text-sm font-medium text-surface"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{dictionary.community.backToStories}</span>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <article className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href={localeHref(locale, '/stories')}
        className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>{dictionary.community.backToStories}</span>
      </Link>

      <header className="space-y-3 border-b border-border pb-6">
        <span className="inline-flex items-center gap-1.5 rounded-sm bg-estimated-bg px-2.5 py-1 text-xs font-medium text-estimated-fg">
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{dictionary.community.ugcBadge}</span>
        </span>
        <h1
          className={`text-3xl font-semibold leading-tight text-primary sm:text-4xl ${
            story.locale === 'km' ? 'font-khmer-copy' : 'font-serif'
          }`}
          lang={story.locale}
        >
          {story.title}
        </h1>
        {story.summary ? (
          <p className="text-base text-muted" lang={story.locale}>
            {story.summary}
          </p>
        ) : null}
        <p className="text-xs text-muted">
          {dictionary.community.byAuthor} {story.authorName} ·{' '}
          {formatLocaleDate(story.createdAt, locale)}
        </p>
      </header>

      <div
        className={`whitespace-pre-line text-base leading-relaxed text-foreground ${
          story.locale === 'km' ? 'font-khmer-copy' : ''
        }`}
        lang={story.locale}
      >
        {story.body}
      </div>
    </article>
  );
}
