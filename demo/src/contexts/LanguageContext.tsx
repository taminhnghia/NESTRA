import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  buildTranslations,
  TRANSLATIONS,
  type AppLang,
  type Translations,
} from '../i18n/translations';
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
    if (saved === 'en' || saved === 'vi') return saved;
  } catch {
    // ignore storage errors in restricted contexts
  }
  return 'vi';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLang>(readInitialLang);
  const [overrides, setOverrides] = useState<TranslationOverrides>(loadTranslationOverrides);

  const setLang = useCallback((next: AppLang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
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
      return lang === 'en' ? enOrFallback || viOrKey : viOrKey;
    },
    [lang, overrides]
  );

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const t = useMemo(() => buildTranslations(lang, overrides[lang]), [lang, overrides]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang,
      toggleLang,
      t,
      tr,
      overrides,
      updateOverride,
      resetOverrides,
      replaceOverrides,
    }),
    [lang, setLang, toggleLang, t, tr, overrides, updateOverride, resetOverrides, replaceOverrides]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      lang: 'vi',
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
