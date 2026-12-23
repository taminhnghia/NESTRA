import { useLanguage } from '../contexts/LanguageContext';

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { lang, setLang } = useLanguage();

  return (
    <div
      role="group"
      aria-label={lang === 'vi' ? 'Chọn ngôn ngữ' : 'Select language'}
      className={`inline-flex items-center rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] p-0.5 shrink-0 ${
        compact ? 'text-[11px]' : 'text-xs'
      }`}
    >
      {(['vi', 'en'] as const).map((code) => {
        const active = lang === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLang(code)}
            aria-pressed={active}
            className={`px-2 py-1 rounded-md font-semibold uppercase tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
              active
                ? 'bg-[#102A43] text-white'
                : 'text-[#64748B] hover:text-[#102A43]'
            }`}
          >
            {code}
          </button>
        );
      })}
    </div>
  );
}
