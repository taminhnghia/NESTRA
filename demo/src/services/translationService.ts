import { ALL_TRANSLATION_KEYS, FLAT_TRANSLATIONS, type AppLang } from '../i18n/translations';

export const TRANSLATION_OVERRIDES_KEY = 'nestra_i18n_overrides_v1';

export type TranslationOverrides = Record<AppLang, Record<string, string>>;

export interface TranslationCoverageStats {
  totalKeys: number;
  viCount: number;
  enCount: number;
  viPercent: number;
  enPercent: number;
  missingViKeys: string[];
  missingEnKeys: string[];
  overrideCount: number;
}

export interface AutoTranslateAdapterStatus {
  provider: 'GEMINI_API';
  endpoint: string;
  configured: boolean;
  mode: 'DEMO_LOCAL_GLOSSARY' | 'SERVER_API';
}

/**
 * Future production server-side translation adapter contract.
 * In local Demo Mode (no backend server.ts), `configured` is strictly `false`.
 */
export const AUTO_TRANSLATE_ADAPTER_STATUS: AutoTranslateAdapterStatus = {
  provider: 'GEMINI_API',
  endpoint: '/api/admin/translate',
  configured: false,
  mode: 'DEMO_LOCAL_GLOSSARY',
};

export function createEmptyOverrides(): TranslationOverrides {
  return { vi: {}, en: {} };
}

export function loadTranslationOverrides(): TranslationOverrides {
  try {
    const raw = window.localStorage.getItem(TRANSLATION_OVERRIDES_KEY);
    if (!raw) return createEmptyOverrides();
    const parsed = JSON.parse(raw) as Partial<TranslationOverrides>;
    return {
      vi: parsed?.vi && typeof parsed.vi === 'object' ? { ...parsed.vi } : {},
      en: parsed?.en && typeof parsed.en === 'object' ? { ...parsed.en } : {},
    };
  } catch {
    return createEmptyOverrides();
  }
}

export function saveTranslationOverrides(overrides: TranslationOverrides): void {
  try {
    window.localStorage.setItem(TRANSLATION_OVERRIDES_KEY, JSON.stringify(overrides));
  } catch {
    // ignore quota / private mode errors
  }
}

export function resolveTranslationValue(
  lang: AppLang,
  key: string,
  overrides: TranslationOverrides
): string {
  const custom = overrides[lang]?.[key];
  if (typeof custom === 'string' && custom.trim().length > 0) return custom;
  return FLAT_TRANSLATIONS[lang]?.[key] ?? '';
}

export function computeTranslationCoverage(
  overrides: TranslationOverrides
): TranslationCoverageStats {
  const missingViKeys: string[] = [];
  const missingEnKeys: string[] = [];

  for (const key of ALL_TRANSLATION_KEYS) {
    if (!resolveTranslationValue('vi', key, overrides).trim()) missingViKeys.push(key);
    if (!resolveTranslationValue('en', key, overrides).trim()) missingEnKeys.push(key);
  }

  const totalKeys = ALL_TRANSLATION_KEYS.length;
  const viCount = totalKeys - missingViKeys.length;
  const enCount = totalKeys - missingEnKeys.length;
  const overrideCount =
    Object.values(overrides.vi).filter((v) => v.trim().length > 0).length +
    Object.values(overrides.en).filter((v) => v.trim().length > 0).length;

  return {
    totalKeys,
    viCount,
    enCount,
    viPercent: totalKeys > 0 ? Math.round((viCount / totalKeys) * 100) : 100,
    enPercent: totalKeys > 0 ? Math.round((enCount / totalKeys) * 100) : 100,
    missingViKeys,
    missingEnKeys,
    overrideCount,
  };
}

/**
 * Deterministic PropTech glossary for offline Demo Mode auto-fill.
 * Never claims to call a live LLM when running without `/api/admin/translate`.
 */
const PROPTECH_GLOSSARY_VI_TO_EN: Array<[RegExp, string]> = [
  [/Tổng quan/gi, 'Overview'],
  [/Bất động sản/gi, 'Properties'],
  [/Chủ sở hữu/gi, 'Owner'],
  [/Chủ nhà/gi, 'Host'],
  [/Môi giới/gi, 'Broker'],
  [/Cư dân/gi, 'Resident'],
  [/Hợp đồng/gi, 'Contract'],
  [/Hóa đơn/gi, 'Invoice'],
  [/Thanh toán/gi, 'Payment'],
  [/Bảo trì/gi, 'Maintenance'],
  [/Lịch xem/gi, 'Viewing'],
  [/Còn trống/gi, 'Available'],
  [/Sắp trống/gi, 'Available soon'],
  [/Đã xác thực/gi, 'Verified'],
  [/Đăng tin miễn phí/gi, 'Post Free Listing'],
  [/Tìm phòng/gi, 'Find Rentals'],
  [/Bản đồ/gi, 'Map'],
  [/Bộ lọc/gi, 'Filters'],
  [/Xóa bộ lọc/gi, 'Clear filters'],
  [/Quản trị hệ thống/gi, 'System Administration'],
  [/Cờ tính năng/gi, 'Feature Flags'],
  [/Thương hiệu/gi, 'Branding'],
  [/Sao lưu/gi, 'Backup'],
  [/Hoa hồng/gi, 'Commission'],
  [/Đối soát/gi, 'Settlement'],
  [/Tài liệu/gi, 'Documents'],
  [/Thử nghiệm/gi, 'Demo'],
];

const PROPTECH_GLOSSARY_EN_TO_VI: Array<[RegExp, string]> = [
  [/\bOverview\b/gi, 'Tổng quan'],
  [/\bProperties\b/gi, 'Bất động sản'],
  [/\bOwner\b/gi, 'Chủ sở hữu'],
  [/\bHost\b/gi, 'Chủ nhà'],
  [/\bBroker\b/gi, 'Môi giới'],
  [/\bResident\b/gi, 'Cư dân'],
  [/\bContract\b/gi, 'Hợp đồng'],
  [/\bInvoice\b/gi, 'Hóa đơn'],
  [/\bPayment\b/gi, 'Thanh toán'],
  [/\bMaintenance\b/gi, 'Bảo trì'],
  [/\bViewing\b/gi, 'Lịch xem'],
  [/\bAvailable soon\b/gi, 'Sắp trống'],
  [/\bAvailable\b/gi, 'Còn trống'],
  [/\bVerified\b/gi, 'Đã xác thực'],
  [/\bPost Free Listing\b/gi, 'Đăng tin miễn phí'],
  [/\bFind Rentals\b/gi, 'Tìm thuê'],
  [/\bMap\b/gi, 'Bản đồ'],
  [/\bFilters\b/gi, 'Bộ lọc'],
  [/\bFeature Flags\b/gi, 'Cờ tính năng'],
  [/\bBranding\b/gi, 'Thương hiệu'],
  [/\bBackup\b/gi, 'Sao lưu'],
  [/\bCommission\b/gi, 'Hoa hồng'],
  [/\bSettlement\b/gi, 'Đối soát'],
  [/\bDocuments\b/gi, 'Tài liệu'],
  [/\bDemo\b/gi, 'Thử nghiệm'],
];

export function translatePhraseLocalDemo(
  text: string,
  sourceLang: AppLang,
  targetLang: AppLang
): string {
  if (!text.trim() || sourceLang === targetLang) return text;
  const rules =
    sourceLang === 'vi' ? PROPTECH_GLOSSARY_VI_TO_EN : PROPTECH_GLOSSARY_EN_TO_VI;
  let result = text;
  for (const [pattern, replacement] of rules) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

export interface AutoTranslateResult {
  nextOverrides: TranslationOverrides;
  filledCount: number;
  mode: 'DEMO_LOCAL_GLOSSARY';
}

export function autoTranslateMissingLocal(
  sourceLang: AppLang,
  targetLang: AppLang,
  overrides: TranslationOverrides
): AutoTranslateResult {
  const nextTarget = { ...overrides[targetLang] };
  let filledCount = 0;

  for (const key of ALL_TRANSLATION_KEYS) {
    const existingTarget = resolveTranslationValue(targetLang, key, overrides);
    if (existingTarget.trim().length > 0) continue;
    const sourceVal = resolveTranslationValue(sourceLang, key, overrides);
    if (!sourceVal.trim()) continue;
    nextTarget[key] = translatePhraseLocalDemo(sourceVal, sourceLang, targetLang);
    filledCount += 1;
  }

  return {
    nextOverrides: {
      ...overrides,
      [targetLang]: nextTarget,
    },
    filledCount,
    mode: 'DEMO_LOCAL_GLOSSARY',
  };
}

export function exportTranslationPackJson(overrides: TranslationOverrides): string {
  const merged = {
    version: '1.3.0',
    exportedAt: new Date().toISOString(),
    overrides,
    catalog: {
      vi: Object.fromEntries(
        ALL_TRANSLATION_KEYS.map((k) => [k, resolveTranslationValue('vi', k, overrides)])
      ),
      en: Object.fromEntries(
        ALL_TRANSLATION_KEYS.map((k) => [k, resolveTranslationValue('en', k, overrides)])
      ),
    },
  };
  return JSON.stringify(merged, null, 2);
}

export function parseTranslationPackJson(
  raw: string
): { ok: true; overrides: TranslationOverrides } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as {
      overrides?: Partial<TranslationOverrides>;
      vi?: Record<string, string>;
      en?: Record<string, string>;
    };
    const next = createEmptyOverrides();
    if (parsed.overrides && typeof parsed.overrides === 'object') {
      if (parsed.overrides.vi && typeof parsed.overrides.vi === 'object') {
        for (const [k, v] of Object.entries(parsed.overrides.vi)) {
          if (typeof v === 'string') next.vi[k] = v;
        }
      }
      if (parsed.overrides.en && typeof parsed.overrides.en === 'object') {
        for (const [k, v] of Object.entries(parsed.overrides.en)) {
          if (typeof v === 'string') next.en[k] = v;
        }
      }
      return { ok: true, overrides: next };
    }
    if (parsed.vi || parsed.en) {
      if (parsed.vi && typeof parsed.vi === 'object') {
        for (const [k, v] of Object.entries(parsed.vi)) {
          if (typeof v === 'string') next.vi[k] = v;
        }
      }
      if (parsed.en && typeof parsed.en === 'object') {
        for (const [k, v] of Object.entries(parsed.en)) {
          if (typeof v === 'string') next.en[k] = v;
        }
      }
      return { ok: true, overrides: next };
    }
    return { ok: false, error: 'Định dạng JSON gói ngôn ngữ không hợp lệ.' };
  } catch {
    return { ok: false, error: 'Không thể đọc tệp JSON.' };
  }
}
