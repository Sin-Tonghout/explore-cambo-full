import { notFound } from 'next/navigation';
import { AdminWorkspace } from '@/components/admin/admin-workspace';
import { getDictionary } from '@/lib/i18n';
import { isValidLocale } from '@/lib/i18n/config';

export default async function AdminPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isValidLocale(locale)) notFound();
  const dictionary = getDictionary(locale);

  return <AdminWorkspace locale={locale} dictionary={dictionary} />;
}
