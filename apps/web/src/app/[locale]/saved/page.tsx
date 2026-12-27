import { notFound } from 'next/navigation';
import { SavedWorkspace } from '@/components/community/saved-workspace';
import { getDictionary } from '@/lib/i18n';
import { isValidLocale } from '@/lib/i18n/config';

export default async function SavedPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isValidLocale(locale)) notFound();
  const dictionary = getDictionary(locale);

  return <SavedWorkspace locale={locale} dictionary={dictionary} />;
}
