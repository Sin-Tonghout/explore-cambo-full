import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { MobileBottomNav, SiteHeader } from '@/components/layout/site-header';
import { SiteFooter } from '@/components/layout/site-footer';
import { getDictionary } from '@/lib/i18n';
import { isValidLocale, SUPPORTED_LOCALES } from '@/lib/i18n/config';

export function generateStaticParams() {
  return SUPPORTED_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};
  const dictionary = getDictionary(locale);
  return {
    title: dictionary.meta.siteTitle,
    description: dictionary.meta.siteDescription,
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }
  const dictionary = getDictionary(locale);

  return (
    <div
      lang={locale}
      className={`flex min-h-screen flex-col ${locale === 'km' ? 'font-khmer-ui' : ''}`}
    >
      <SiteHeader locale={locale} dictionary={dictionary} />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <SiteFooter locale={locale} dictionary={dictionary} />
      <MobileBottomNav locale={locale} dictionary={dictionary} />
    </div>
  );
}
