/**
 * The site's languages. English is served at `/`, every other locale under
 * its own prefix (`/de/`). To add one: list it here, give it a label, and add
 * a dictionary in ./locales with every key the English one has.
 */
export const locales = ['en'] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = 'en';

/** Each language's name, in that language, for the language switcher. */
export const localeLabels: Record<Locale, string> = {
  en: 'English',
};

/** BCP 47 tags for `<html lang>` and `hreflang`. */
export const localeTags: Record<Locale, string> = {
  en: 'en',
};
