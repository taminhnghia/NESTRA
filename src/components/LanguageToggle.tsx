import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, Search } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { LOCALE_META_MAP, searchLocales } from '../i18n/localeMeta';

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { lang, setLang } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const activeMeta = LOCALE_META_MAP[lang] ?? LOCALE_META_MAP.vi;
  const filtered = useMemo(() => searchLocales(query), [query]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (ev: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.setTimeout(() => searchRef.current?.focus(), 40);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrapperRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => {
          setQuery('');
          setOpen((v) => !v);
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={lang === 'vi' ? 'Chọn ngôn ngữ' : 'Select language'}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] hover:bg-white hover:border-[#CBD5E1] text-[#102A43] font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[36px] ${
          compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
        }`}
      >
        <Globe className="w-3.5 h-3.5 text-[#007F64] shrink-0" />
        <span>{compact ? activeMeta.shortLabel : activeMeta.autonym}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-[#64748B] transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={lang === 'vi' ? 'Danh sách ngôn ngữ hiển thị' : 'Display languages'}
          className="absolute right-0 mt-1.5 w-64 max-w-[calc(100vw-2rem)] rounded-xl bg-white border border-[#E2E8F0] shadow-xl z-50 overflow-hidden"
        >
          <div className="p-2 border-b border-[#F1F5F9]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={lang === 'vi' ? 'Tìm ngôn ngữ...' : 'Search language...'}
                className="w-full pl-8 pr-2.5 py-2 text-base sm:text-xs rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#102A43] focus:outline-none focus:ring-2 focus:ring-[#00A982]/40 focus:border-[#00A982]"
              />
            </div>
          </div>

          <ul className="max-h-72 overflow-y-auto py-1">
            {filtered.map((item) => {
              const selected = item.code === lang;
              return (
                <li key={item.code}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      setLang(item.code);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 min-h-[44px] text-left transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#E6F7F3] text-[#007F64] font-semibold'
                        : 'text-[#102A43] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm leading-tight truncate">{item.autonym}</div>
                      <div className="text-[11px] text-[#64748B] truncate">
                        {item.englishName} · {item.code}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.reviewStatus === 'needs_native_review' && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                          Beta
                        </span>
                      )}
                      {selected && <Check className="w-4 h-4 text-[#007F64]" />}
                    </div>
                  </button>
                </li>
              );
            })}
            {filtered.length === 0 && (
              <li className="px-3 py-4 text-center text-xs text-[#64748B]">
                {lang === 'vi' ? 'Không tìm thấy ngôn ngữ phù hợp' : 'No matching languages'}
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
