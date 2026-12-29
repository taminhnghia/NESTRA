import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  buildTranslations,
  TRANSLATIONS,
  type AppLang,
  type Translations,
} from '../i18n/translations';
import {
  LOCALE_META_MAP,
  normalizeAppLang,
  type LocaleMeta,
} from '../i18n/localeMeta';
import {
  createEmptyOverrides,
  loadTranslationOverrides,
  resolveTranslationValue,
  saveTranslationOverrides,
  type TranslationOverrides,
} from '../services/translationService';

const STORAGE_KEY = 'nestra_lang';

interface LanguageContextValue {
  lang: AppLang;
  localeMeta: LocaleMeta;
  setLang: (next: AppLang) => void;
  toggleLang: () => void;
  t: Translations;
  tr: (key: string, fallback?: string) => string;
  overrides: TranslationOverrides;
  updateOverride: (targetLang: AppLang, key: string, value: string) => void;
  resetOverrides: () => void;
  replaceOverrides: (next: TranslationOverrides) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readInitialLang(): AppLang {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) return normalizeAppLang(saved);
  } catch {
    // ignore storage errors in restricted contexts
  }
  return 'vi';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLang>(readInitialLang);
  const [overrides, setOverrides] = useState<TranslationOverrides>(loadTranslationOverrides);

  const setLang = useCallback((next: AppLang) => {
    const normalized = normalizeAppLang(next);
    setLangState(normalized);
    try {
      window.localStorage.setItem(STORAGE_KEY, normalized);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === 'vi' ? 'en' : 'vi');
  }, [lang, setLang]);

  const updateOverride = useCallback((targetLang: AppLang, key: string, value: string) => {
    setOverrides((prev) => {
      const nextTarget = { ...prev[targetLang] };
      if (!value.trim()) {
        delete nextTarget[key];
      } else {
        nextTarget[key] = value;
      }
      const next: TranslationOverrides = { ...prev, [targetLang]: nextTarget };
      saveTranslationOverrides(next);
      return next;
    });
  }, []);

  const resetOverrides = useCallback(() => {
    const empty = createEmptyOverrides();
    setOverrides(empty);
    saveTranslationOverrides(empty);
  }, []);

  const replaceOverrides = useCallback((next: TranslationOverrides) => {
    setOverrides(next);
    saveTranslationOverrides(next);
  }, []);

  const tr = useCallback(
    (viOrKey: string, enOrFallback = '') => {
      const resolved = resolveTranslationValue(lang, viOrKey, overrides);
      if (resolved) return resolved;
      return lang === 'vi' ? viOrKey : enOrFallback || viOrKey;
    },
    [lang, overrides]
  );

  const localeMeta = useMemo(() => LOCALE_META_MAP[lang] ?? LOCALE_META_MAP.vi, [lang]);

  useEffect(() => {
    document.documentElement.lang = localeMeta.bcp47;
  }, [localeMeta]);

  const t = useMemo(() => buildTranslations(lang, overrides[lang]), [lang, overrides]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      localeMeta,
      setLang,
      toggleLang,
      t,
      tr,
      overrides,
      updateOverride,
      resetOverrides,
      replaceOverrides,
    }),
    [lang, localeMeta, setLang, toggleLang, t, tr, overrides, updateOverride, resetOverrides, replaceOverrides]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      lang: 'vi',
      localeMeta: LOCALE_META_MAP.vi,
      setLang: () => undefined,
      toggleLang: () => undefined,
      t: TRANSLATIONS.vi,
      tr: (viOrKey, _enOrFallback = '') => viOrKey,
      overrides: createEmptyOverrides(),
      updateOverride: () => undefined,
      resetOverrides: () => undefined,
      replaceOverrides: () => undefined,
    };
  }
  return ctx;
}
