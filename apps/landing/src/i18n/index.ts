import { defaultLocale, type Locale, locales } from './config';
import en from './locales/en';

export type Dictionary = typeof en;

const dictionaries: Record<Locale, Dictionary> = { en };

export { defaultLocale, type Locale, localeLabels, locales, localeTags } from './config';

/** The strings for a locale. */
export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

/** A path on this site in a locale: `/` for English, `/de/` for German. */
export function localizePath(locale: Locale, path = '/'): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return locale === defaultLocale ? clean : `/${locale}${clean}`;
}

/** The locales other than the default, which get a URL prefix. */
export const prefixedLocales = locales.filter((l) => l !== defaultLocale);

export function isLocale(value: string | undefined): value is Locale {
  return !!value && (locales as readonly string[]).includes(value);
}
