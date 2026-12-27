'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, BookOpen, PenLine, Users } from 'lucide-react';
import type { AuthUserDto, StorySummaryDto } from '@explore-cambo/contracts';
import type { Dictionary } from '@/lib/i18n';
import { formatLocaleDate, localeHref, type Locale } from '@/lib/i18n/config';
import { communityClient } from '@/lib/api/community-client';
import { authClient } from '@/lib/api/planner-client';

export function StoriesWorkspace({
  locale,
  dictionary,
  initialStories,
}: {
  locale: Locale;
  dictionary: Dictionary;
  initialStories: StorySummaryDto[];
}) {
  const [user, setUser] = useState<AuthUserDto | null>(null);
  const [myStories, setMyStories] = useState<StorySummaryDto[]>([]);
  const [storyLocale, setStoryLocale] = useState<Locale>(locale);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadUser() {
      const me = await authClient.me();
      if (!active || !me.ok) return;
      setUser(me.data);
      const mine = await communityClient.listMyStories();
      if (!active || !mine.ok) return;
      setMyStories(mine.data);
    }
    loadUser();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setNotice(null);
    setError(null);

    const res = await communityClient.createStory({
      locale: storyLocale,
      title,
      summary,
      body,
    });
    setSubmitting(false);

    if (!res.ok) {
      setError(res.message);
      return;
    }

    setMyStories((prev) => [res.data, ...prev]);
    setTitle('');
    setSummary('');
    setBody('');
    setNotice(dictionary.community.storyPendingNotice);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      <header className="space-y-2">
        <span className="inline-flex items-center gap-1.5 rounded-sm border border-estimated-border bg-estimated-bg px-2.5 py-1 text-xs font-medium text-estimated-fg">
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{dictionary.community.ugcBadge}</span>
        </span>
        <h1
          className={`text-3xl font-semibold text-primary sm:text-4xl ${
            locale === 'km' ? '' : 'font-serif'
          }`}
        >
          {dictionary.community.storiesTitle}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-muted sm:text-base">
          {dictionary.community.storiesSubtitle}
        </p>
      </header>

      {/* Public Approved Stories */}
      <section className="space-y-4">
        {initialStories.length === 0 ? (
          <div className="rounded-md border border-border bg-surface p-6 text-sm text-muted">
            <BookOpen className="mb-2 h-5 w-5 text-primary" aria-hidden="true" />
            <p className="font-semibold text-foreground">{dictionary.community.noStoriesTitle}</p>
            <p className="mt-1">{dictionary.community.noStoriesBody}</p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {initialStories.map((story) => (
              <Link
                key={story.id}
                href={localeHref(locale, `/stories/${story.slug}`)}
                className="group flex h-full flex-col justify-between gap-4 rounded-md border border-border bg-surface p-6 transition-colors hover:border-primary"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-sm bg-estimated-bg px-2 py-0.5 font-medium text-estimated-fg">
                      {dictionary.community.ugcBadge}
                    </span>
                    <span className="uppercase text-muted">{story.locale}</span>
                  </div>
                  <h2
                    className={`text-xl font-semibold text-primary ${
                      story.locale === 'km' ? 'font-khmer-copy' : 'font-serif'
                    }`}
                    lang={story.locale}
                  >
                    {story.title}
                  </h2>
                  {story.summary ? (
                    <p
                      className={`text-sm leading-relaxed text-muted ${
                        story.locale === 'km' ? 'font-khmer-copy' : ''
                      }`}
                      lang={story.locale}
                    >
                      {story.summary}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs">
                  <span className="text-muted">
                    {dictionary.community.byAuthor} {story.authorName} ·{' '}
                    {formatLocaleDate(story.createdAt, locale)}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-primary group-hover:underline">
                    <span>{dictionary.community.readStory}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Submit Story Form (Auth required) */}
      <section className="space-y-4 rounded-md border border-border bg-surface p-6 sm:p-8">
        <div className="flex items-center gap-2">
          <PenLine className="h-5 w-5 text-primary" aria-hidden="true" />
          <h2 className="text-xl font-semibold text-primary">
            {dictionary.community.writeStoryHeading}
          </h2>
        </div>

        {!user ? (
          <p className="text-sm text-muted">
            {dictionary.community.signInToContribute}{' '}
            <Link
              href={localeHref(locale, '/saved')}
              className="font-semibold text-primary underline"
            >
              {dictionary.nav.saved}
            </Link>
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-4">
              <div className="space-y-1 sm:col-span-3">
                <label htmlFor="story-title" className="block text-xs font-semibold">
                  {dictionary.community.storyTitleLabel}
                </label>
                <input
                  id="story-title"
                  type="text"
                  required
                  minLength={3}
                  maxLength={200}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="min-h-11 w-full rounded-sm border border-border-strong bg-surface px-3 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="story-locale" className="block text-xs font-semibold">
                  {dictionary.community.storyLocaleLabel}
                </label>
                <select
                  id="story-locale"
                  value={storyLocale}
                  onChange={(e) => setStoryLocale(e.target.value as Locale)}
                  className="min-h-11 w-full rounded-sm border border-border-strong bg-surface px-3 text-sm"
                >
                  <option value="en">English (EN)</option>
                  <option value="km">ភាសាខ្មែរ (KM)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="story-summary" className="block text-xs font-semibold">
                {dictionary.community.storySummaryLabel}
              </label>
              <input
                id="story-summary"
                type="text"
                maxLength={500}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="min-h-11 w-full rounded-sm border border-border-strong bg-surface px-3 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="story-body" className="block text-xs font-semibold">
                {dictionary.community.storyBodyLabel}
              </label>
              <textarea
                id="story-body"
                required
                minLength={20}
                maxLength={50000}
                rows={6}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full rounded-sm border border-border-strong bg-surface p-3 text-sm"
              />
            </div>

            {notice ? (
              <div
                role="status"
                className="rounded-sm border border-verified-border bg-verified-bg px-4 py-2.5 text-sm text-verified-fg"
              >
                {notice}
              </div>
            ) : null}
            {error ? (
              <div
                role="alert"
                className="rounded-sm border border-danger-border bg-danger-bg px-4 py-2.5 text-sm text-danger-fg"
              >
                {error}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-11 items-center rounded-sm bg-primary px-5 text-sm font-semibold text-surface hover:bg-primary-hover disabled:opacity-60"
            >
              {dictionary.community.submitStoryButton}
            </button>
          </form>
        )}

        {user && myStories.length > 0 ? (
          <div className="space-y-3 border-t border-border pt-6">
            <h3 className="text-sm font-semibold text-foreground">
              {dictionary.community.myStoriesHeading}
            </h3>
            <ul className="divide-y divide-border text-sm">
              {myStories.map((story) => (
                <li
                  key={story.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <span className="font-medium text-foreground">{story.title}</span>
                  <span className="rounded-sm border border-border bg-background px-2 py-0.5 text-xs font-medium text-muted">
                    {dictionary.community.moderationStatus[story.status]}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>
    </div>
  );
}
