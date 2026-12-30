import Image from 'next/image';
import Link from 'next/link';
import { localeHref, type Locale } from '@/lib/i18n/config';

// Khmer is written as \u codes so PowerShell cannot garble it
const photos = [
  { file: 'angkor.jpg', en: 'Siem Reap', km: '\u179F\u17C0\u1798\u179A\u17B6\u1794', author: 'Diego Delso', license: 'CC BY-SA 3.0', licensePath: 'by-sa/3.0', source: 'Angkor_Wat,_Camboya,_2013-08-16,_DD_096.JPG' },
  { file: 'kampot.jpg', en: 'Kampot', km: '\u1780\u17C6\u1796\u178F', author: 'Adam Jones', license: 'CC BY-SA 2.0', licensePath: 'by-sa/2.0', source: 'Sunset_Boat_along_Kampot_River_-_Kampot_-_Cambodia_(48528860111).jpg' },
  { file: 'koh-rong-beach.jpg', en: 'Preah Sihanouk', km: '\u1796\u17D2\u179A\u17C7\u179F\u17B8\u17A0\u1793\u17BB', author: 'Wikirictor', license: 'CC BY-SA 3.0', licensePath: 'by-sa/3.0', source: 'Sok_San_Beach_bay_Koh_Rong.jpg' },
];

export function HeroPhotoStack({ locale }: { locale: Locale }) {
  return (
    <div className="order-last mx-auto w-full max-w-sm">
      <div className="hero-stack">
        <div className="hero-layer">
          {photos.map((photo, index) => (
            <Link
              key={photo.file}
              href={`${localeHref(locale, '/explore')}?q=${encodeURIComponent(photo[locale])}`}
              className="relative mx-auto block h-28 overflow-hidden shadow-xl"
              style={{ width: `${60 + index * 20}%` }}
            >
              <Image src={`/photos/${photo.file}`} alt="" fill sizes="384px" loading="eager" className="object-cover" />
              <span className="absolute bottom-0 left-0 bg-night-950/80 px-3 py-1 text-sm font-semibold text-ivory-50">{photo[locale]}</span>
            </Link>
          ))}
        </div>
      </div>
      <p className="mt-4 text-xs text-ivory-50/80">
        {locale === 'km' ? '\u179A\u17BC\u1794\u1790\u178F' : 'Photos'}:{' '}
        {photos.map((photo) => (
          <span key={photo.file} className="mr-2 inline-block">
            <a className="underline" href={`https://commons.wikimedia.org/wiki/File:${photo.source}`}>{photo.author}</a>{' '}
            (<a className="underline" href={`https://creativecommons.org/licenses/${photo.licensePath}/`}>{photo.license}</a>)
          </span>
        ))}
        {locale === 'en' ? 'Resized and cropped.' : null}
      </p>
    </div>
  );
}