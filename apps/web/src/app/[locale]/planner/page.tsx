import { notFound } from 'next/navigation';
import { PlannerWorkspace } from '@/components/planner/planner-workspace';
import { getDictionary } from '@/lib/i18n';
import { isValidLocale } from '@/lib/i18n/config';

export default async function PlannerPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isValidLocale(locale)) notFound();
  const dictionary = getDictionary(locale);

  return <PlannerWorkspace locale={locale} dictionary={dictionary} />;
}
