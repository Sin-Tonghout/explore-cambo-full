import type { Metadata } from 'next';
import { Inter, Noto_Sans_Khmer, Playfair_Display } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const playfairDisplay = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-playfair-display',
  display: 'swap',
});

const notoSansKhmer = Noto_Sans_Khmer({
  subsets: ['khmer'],
  variable: '--font-noto-sans-khmer',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Explore Cambo',
  description:
    'Discover Cambodia, plan editable itineraries, and explore verified destination facts in Khmer and English.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${playfairDisplay.variable} ${notoSansKhmer.variable}`}
    >
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
