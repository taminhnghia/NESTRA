export type AppLang = 'vi' | 'en' | 'zh-Hans' | 'zh-Hant' | 'ko' | 'ru';

export interface LocaleMeta {
  code: AppLang;
  /** Autonym displayed inside the language picker */
  autonym: string;
  /** English descriptor used for search matching only */
  englishName: string;
  /** Search aliases (case-insensitive) */
  keywords: string[];
  /** Standard BCP-47 tag used with Intl APIs and document.documentElement.lang */
  bcp47: string;
  /** Native-speaker review state — never claim unreviewed machine packs are verified */
  reviewStatus: 'verified_primary' | 'needs_native_review';
  /** Badge short code */
  shortLabel: string;
}

export const SUPPORTED_LOCALES: readonly LocaleMeta[] = [
  {
    code: 'vi',
    autonym: 'Tiếng Việt',
    englishName: 'Vietnamese',
    keywords: ['vi', 'viet', 'vietnamese', 'tieng viet', 'vn'],
    bcp47: 'vi-VN',
    reviewStatus: 'verified_primary',
    shortLabel: 'VI',
  },
  {
    code: 'en',
    autonym: 'English',
    englishName: 'English',
    keywords: ['en', 'eng', 'english', 'anh'],
    bcp47: 'en-US',
    reviewStatus: 'verified_primary',
    shortLabel: 'EN',
  },
  {
    code: 'zh-Hans',
    autonym: '简体中文',
    englishName: 'Simplified Chinese',
    keywords: ['zh', 'zh-hans', 'zh-cn', 'simplified', 'chinese', 'trung', 'jian', '简体'],
    bcp47: 'zh-Hans',
    reviewStatus: 'needs_native_review',
    shortLabel: '简',
  },
  {
    code: 'zh-Hant',
    autonym: '繁體中文',
    englishName: 'Traditional Chinese',
    keywords: ['zh', 'zh-hant', 'zh-tw', 'zh-hk', 'traditional', 'chinese', 'dai loan', 'fan', '繁體'],
    bcp47: 'zh-Hant',
    reviewStatus: 'needs_native_review',
    shortLabel: '繁',
  },
  {
    code: 'ko',
    autonym: '한국어',
    englishName: 'Korean',
    keywords: ['ko', 'kr', 'korean', 'han', 'han quoc', '한국'],
    bcp47: 'ko-KR',
    reviewStatus: 'needs_native_review',
    shortLabel: 'KO',
  },
  {
    code: 'ru',
    autonym: 'Русский',
    englishName: 'Russian',
    keywords: ['ru', 'russian', 'nga', 'русский'],
    bcp47: 'ru-RU',
    reviewStatus: 'needs_native_review',
    shortLabel: 'RU',
  },
] as const;

export const LOCALE_META_MAP: Record<AppLang, LocaleMeta> = SUPPORTED_LOCALES.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<AppLang, LocaleMeta>
);

export const ALL_APP_LANGS: readonly AppLang[] = SUPPORTED_LOCALES.map((l) => l.code);

/**
 * Normalize legacy or browser-style language tags (backward-compatible with nestra_lang).
 */
export function normalizeAppLang(raw: string | null | undefined): AppLang {
  if (!raw) return 'vi';
  const trimmed = raw.trim();
  if (trimmed === 'vi' || trimmed === 'en' || trimmed === 'zh-Hans' || trimmed === 'zh-Hant' || trimmed === 'ko' || trimmed === 'ru') {
    return trimmed;
  }
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('zh-hant') || lower === 'zh-tw' || lower === 'zh-hk' || lower === 'zh-mo') return 'zh-Hant';
  if (lower.startsWith('zh')) return 'zh-Hans';
  if (lower.startsWith('ko')) return 'ko';
  if (lower.startsWith('ru')) return 'ru';
  if (lower.startsWith('en')) return 'en';
  return 'vi';
}

export function isAppLang(value: string): value is AppLang {
  return (ALL_APP_LANGS as readonly string[]).includes(value);
}

export function searchLocales(query: string): LocaleMeta[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...SUPPORTED_LOCALES];
  return SUPPORTED_LOCALES.filter(
    (l) =>
      l.autonym.toLowerCase().includes(q) ||
      l.englishName.toLowerCase().includes(q) ||
      l.code.toLowerCase().includes(q) ||
      l.keywords.some((kw) => kw.includes(q))
  );
}

/**
 * Format currency using Intl while strictly preserving the ORIGINAL transaction currency.
 * Never silently converts VND to another currency.
 */
export function formatLocaleCurrency(amount: number, lang: AppLang, currencyCode = 'VND'): string {
  const safeCurrency = /^[A-Z]{3}$/.test(currencyCode.toUpperCase()) ? currencyCode.toUpperCase() : 'VND';
  const bcp47 = LOCALE_META_MAP[lang]?.bcp47 ?? 'vi-VN';
  try {
    return new Intl.NumberFormat(bcp47, {
      style: 'currency',
      currency: safeCurrency,
      maximumFractionDigits: safeCurrency === 'VND' || safeCurrency === 'KRW' ? 0 : 2,
    }).format(amount);
  } catch {
    return `${Math.round(amount).toLocaleString('en-US')} ${safeCurrency}`;
  }
}

export function formatLocaleNumber(value: number, lang: AppLang, options?: Intl.NumberFormatOptions): string {
  const bcp47 = LOCALE_META_MAP[lang]?.bcp47 ?? 'vi-VN';
  try {
    return new Intl.NumberFormat(bcp47, options).format(value);
  } catch {
    return String(value);
  }
}

export function formatLocaleDate(
  input: Date | string | number,
  lang: AppLang,
  options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' }
): string {
  const date = input instanceof Date ? input : new Date(input);
  if (!Number.isFinite(date.getTime())) return '';
  const bcp47 = LOCALE_META_MAP[lang]?.bcp47 ?? 'vi-VN';
  try {
    return new Intl.DateTimeFormat(bcp47, options).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}
