import type { Locale } from './config';
import { enDictionary } from './dictionaries/en';
import { kmDictionary } from './dictionaries/km';
import type { Dictionary } from './dictionaries/types';

export type { Dictionary };

const DICTIONARIES: Record<Locale, Dictionary> = {
  en: enDictionary,
  km: kmDictionary,
};

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}
