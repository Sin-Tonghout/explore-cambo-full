import { notFound } from 'next/navigation';
import type { ApiSuccessResponse, StorySummaryDto } from '@explore-cambo/contracts';
import { StoriesWorkspace } from '@/components/community/stories-workspace';
import { getDictionary } from '@/lib/i18n';
import { isValidLocale } from '@/lib/i18n/config';

export const dynamic = 'force-dynamic';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:4000/api/v1'
).replace(/\/$/, '');

async function loadApprovedStories(): Promise<StorySummaryDto[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/stories?pageSize=24`, { cache: 'no-store' });
    if (!res.ok) return [];
    const body = (await res.json()) as ApiSuccessResponse<StorySummaryDto[]>;
    return body.data;
  } catch {
    return [];
  }
}

export default async function StoriesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isValidLocale(locale)) notFound();
  const dictionary = getDictionary(locale);
  const stories = await loadApprovedStories();

  return <StoriesWorkspace locale={locale} dictionary={dictionary} initialStories={stories} />;
}
