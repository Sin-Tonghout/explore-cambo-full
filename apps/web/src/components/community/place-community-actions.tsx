'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { Bookmark, BookmarkCheck, MessageSquare, Star } from 'lucide-react';
import type { AuthUserDto, ReviewDto } from '@explore-cambo/contracts';
import type { Dictionary } from '@/lib/i18n';
import { formatLocaleDate, localeHref, type Locale } from '@/lib/i18n/config';
import { communityClient } from '@/lib/api/community-client';
import { authClient } from '@/lib/api/planner-client';

export function PlaceFavoriteButton({
  placeId,
  locale,
  dictionary,
}: {
  placeId: string;
  locale: Locale;
  dictionary: Dictionary;
}) {
  const [user, setUser] = useState<AuthUserDto | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      const me = await authClient.me();
      if (!active || !me.ok) return;
      setUser(me.data);
      const favs = await communityClient.listFavorites(locale);
      if (!active || !favs.ok) return;
      setSaved(favs.data.some((f) => f.placeId === placeId));
    }
    load();
    return () => {
      active = false;
    };
  }, [locale, placeId]);

  const handleToggle = async () => {
    if (!user) {
      setHint(dictionary.community.signInToSave);
      return;
    }
    setBusy(true);
    setHint(null);
    const res = saved
      ? await communityClient.removeFavorite(placeId)
      : await communityClient.addFavorite(placeId);
    setBusy(false);
    if (!res.ok) {
      setHint(res.message);
      return;
    }
    setSaved(!saved);
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={busy}
        onClick={handleToggle}
        aria-pressed={saved}
        className={`inline-flex min-h-11 items-center gap-2 rounded-sm border px-4 text-sm font-semibold transition-colors disabled:opacity-60 ${
          saved
            ? 'border-primary bg-primary text-surface'
            : 'border-primary bg-surface text-primary hover:bg-surface-subtle'
        }`}
      >
        {saved ? (
          <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Bookmark className="h-4 w-4" aria-hidden="true" />
        )}
        <span>{saved ? dictionary.community.savedPlace : dictionary.community.savePlace}</span>
      </button>
      {hint ? (
        <p className="text-xs text-muted">
          {hint}{' '}
          {!user ? (
            <Link
              href={localeHref(locale, '/saved')}
              className="font-semibold text-primary underline"
            >
              {dictionary.nav.saved}
            </Link>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}

export function PlaceReviewsSection({
  placeId,
  locale,
  dictionary,
}: {
  placeId: string;
  locale: Locale;
  dictionary: Dictionary;
}) {
  const [reviews, setReviews] = useState<ReviewDto[]>([]);
  const [user, setUser] = useState<AuthUserDto | null>(null);
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      const [revRes, meRes] = await Promise.all([
        communityClient.listApprovedReviews(placeId),
        authClient.me(),
      ]);
      if (!active) return;
      if (revRes.ok) setReviews(revRes.data);
      if (meRes.ok) setUser(meRes.data);
    }
    load();
    return () => {
      active = false;
    };
  }, [placeId]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setNotice(null);
    setError(null);

    const res = await communityClient.createReview(placeId, rating, body);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.message);
      return;
    }

    setBody('');
    setRating(5);
    setNotice(dictionary.community.reviewPendingNotice);
  };

  return (
    <section className="space-y-4 rounded-md border border-border bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-primary" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-primary">
            {dictionary.community.reviewsHeading}
          </h2>
        </div>
        <span className="text-xs text-muted">{dictionary.community.moderationNotice}</span>
      </div>

      {reviews.length === 0 ? (
        <p className="text-sm text-muted">{dictionary.community.noReviewsNote}</p>
      ) : (
        <ul className="space-y-3">
          {reviews.map((review) => (
            <li
              key={review.id}
              className="space-y-2 rounded-sm border border-border bg-background p-4 text-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-foreground">{review.authorName}</span>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-accent-text">
                  <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>{review.rating}/5</span>
                  <span className="text-muted">· {formatLocaleDate(review.createdAt, locale)}</span>
                </span>
              </div>
              {review.body ? (
                <p className="leading-relaxed text-foreground">{review.body}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {user ? (
        <form onSubmit={handleSubmit} className="space-y-3 border-t border-border pt-4">
          <h3 className="text-sm font-semibold text-foreground">
            {dictionary.community.writeReviewHeading}
          </h3>
          <div className="space-y-1">
            <label htmlFor="review-rating" className="block text-xs font-semibold text-foreground">
              {dictionary.community.ratingLabel}
            </label>
            <select
              id="review-rating"
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="min-h-10 rounded-sm border border-border-strong bg-surface px-3 text-sm"
            >
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} / 5
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="review-body" className="block text-xs font-semibold text-foreground">
              {dictionary.community.reviewBodyLabel}
            </label>
            <textarea
              id="review-body"
              rows={3}
              maxLength={5000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-sm border border-border-strong bg-surface p-3 text-sm"
            />
          </div>
          {notice ? (
            <div
              role="status"
              className="rounded-sm border border-verified-border bg-verified-bg px-3 py-2 text-xs text-verified-fg"
            >
              {notice}
            </div>
          ) : null}
          {error ? (
            <div
              role="alert"
              className="rounded-sm border border-danger-border bg-danger-bg px-3 py-2 text-xs text-danger-fg"
            >
              {error}
            </div>
          ) : null}
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-10 items-center rounded-sm bg-primary px-4 text-sm font-semibold text-surface hover:bg-primary-hover disabled:opacity-60"
          >
            {dictionary.community.submitReviewButton}
          </button>
        </form>
      ) : (
        <p className="border-t border-border pt-4 text-xs text-muted">
          {dictionary.community.signInToSave}{' '}
          <Link
            href={localeHref(locale, '/saved')}
            className="font-semibold text-primary underline"
          >
            {dictionary.nav.saved}
          </Link>
        </p>
      )}
    </section>
  );
}
