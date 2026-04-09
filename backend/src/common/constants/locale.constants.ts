export const SUPPORTED_LOCALES = ['zh', 'en'] as const;

export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: SupportedLocale = 'en';

export function normalizeLocale(rawLocale?: string | string[]): SupportedLocale {
  if (!rawLocale) {
    return DEFAULT_LOCALE;
  }

  const localeValue = Array.isArray(rawLocale) ? rawLocale[0] : rawLocale;
  const primaryLocale = localeValue.split(',')[0]?.trim().toLowerCase();

  if (!primaryLocale) {
    return DEFAULT_LOCALE;
  }

  if (primaryLocale.startsWith('zh')) {
    return 'zh';
  }

  if (primaryLocale.startsWith('en')) {
    return 'en';
  }

  return DEFAULT_LOCALE;
}
