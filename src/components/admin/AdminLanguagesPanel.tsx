import { useMemo, useRef, useState } from 'react';
import {
  Download,
  Globe,
  RotateCcw,
  Search,
  Sparkles,
  Upload,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { ALL_TRANSLATION_KEYS, FLAT_TRANSLATIONS, type AppLang } from '../../i18n/translations';
import {
  AUTO_TRANSLATE_ADAPTER_STATUS,
  autoTranslateMissingLocal,
  computeTranslationCoverage,
  exportTranslationPackJson,
  parseTranslationPackJson,
  resolveTranslationValue,
} from '../../services/translationService';

type KeyFilter = 'all' | 'missing' | 'overridden';

export function AdminLanguagesPanel() {
  const { lang, setLang, overrides, updateOverride, resetOverrides, replaceOverrides } =
    useLanguage();
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<KeyFilter>('all');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const coverage = useMemo(() => computeTranslationCoverage(overrides), [overrides]);

  const filteredKeys = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_TRANSLATION_KEYS.filter((key) => {
      const viVal = resolveTranslationValue('vi', key, overrides);
      const enVal = resolveTranslationValue('en', key, overrides);
      const isMissing = !viVal.trim() || !enVal.trim();
      const isOverridden = Boolean(
        overrides.vi[key]?.trim() || overrides.en[key]?.trim()
      );

      if (filterMode === 'missing' && !isMissing) return false;
      if (filterMode === 'overridden' && !isOverridden) return false;
      if (!q) return true;
      return (
        key.toLowerCase().includes(q) ||
        viVal.toLowerCase().includes(q) ||
        enVal.toLowerCase().includes(q)
      );
    });
  }, [search, filterMode, overrides]);

  const handleAutoFill = (sourceLang: AppLang, targetLang: AppLang) => {
    setErrorMessage('');
    const result = autoTranslateMissingLocal(sourceLang, targetLang, overrides);
    replaceOverrides(result.nextOverrides);
    if (result.filledCount === 0) {
      setStatusMessage(
        lang === 'en'
          ? `All ${targetLang.toUpperCase()} keys are already translated (100% complete).`
          : `Tất cả khóa ${targetLang === 'vi' ? 'tiếng Việt' : 'tiếng Anh'} đã được dịch đầy đủ (100%).`
      );
    } else {
      setStatusMessage(
        lang === 'en'
          ? `Filled ${result.filledCount} missing ${targetLang.toUpperCase()} keys using the local Demo glossary.`
          : `Đã tự động điền ${result.filledCount} mục còn thiếu bằng từ điển thử nghiệm cục bộ.`
      );
    }
  };

  const handleExport = () => {
    const json = exportTranslationPackJson(overrides);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nestra-translations-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage(
      lang === 'en'
        ? 'Exported translation pack JSON.'
        : 'Đã xuất tệp gói ngôn ngữ JSON.'
    );
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage('');
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseTranslationPackJson(String(reader.result || ''));
      if (!parsed.ok) {
        setErrorMessage(
          lang === 'en'
            ? 'Invalid translation JSON format.'
            : parsed.error
        );
        return;
      }
      replaceOverrides(parsed.overrides);
      setStatusMessage(
        lang === 'en'
          ? 'Imported translation overrides successfully.'
          : 'Đã nhập bản dịch tùy chỉnh thành công.'
      );
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetAll = () => {
    resetOverrides();
    setErrorMessage('');
    setStatusMessage(
      lang === 'en'
        ? 'Restored default VI and EN dictionaries.'
        : 'Đã khôi phục từ điển tiếng Việt và tiếng Anh mặc định.'
    );
  };

  return (
    <div className="space-y-5">
      {/* Coverage KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
          <div className="text-xs text-[#64748B]">
            {lang === 'en' ? 'Total UI keys' : 'Tổng khóa giao diện'}
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-[#102A43] tabular-nums">
            {coverage.totalKeys}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
          <div className="text-xs text-[#64748B]">
            {lang === 'en' ? 'Vietnamese coverage' : 'Độ phủ tiếng Việt'}
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-[#007F64] tabular-nums">
            {coverage.viPercent}%
          </div>
          <div className="text-[11px] text-[#64748B] tabular-nums">
            {coverage.viCount}/{coverage.totalKeys}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
          <div className="text-xs text-[#64748B]">
            {lang === 'en' ? 'English coverage' : 'Độ phủ tiếng Anh'}
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-[#007F64] tabular-nums">
            {coverage.enPercent}%
          </div>
          <div className="text-[11px] text-[#64748B] tabular-nums">
            {coverage.enCount}/{coverage.totalKeys}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
          <div className="text-xs text-[#64748B]">
            {lang === 'en' ? 'Custom overrides' : 'Mục đã chỉnh sửa'}
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-[#102A43] tabular-nums">
            {coverage.overrideCount}
          </div>
        </div>
      </div>

      {/* Honest adapter notice */}
      <div className="bg-[#E5F8F2] border border-[#00A982]/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs text-[#007F64]">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold text-[#102A43]">
              {lang === 'en'
                ? 'Local Demo Glossary Mode (Server AI endpoint not connected)'
                : 'Chế độ từ điển thử nghiệm cục bộ (chưa kết nối máy chủ dịch tự động)'}
            </div>
            <p className="text-[#007F64]">
              {lang === 'en'
                ? `Edits apply immediately across the app and persist locally. Future batch AI translation connects via ${AUTO_TRANSLATE_ADAPTER_STATUS.endpoint} (configured: ${String(AUTO_TRANSLATE_ADAPTER_STATUS.configured)}).`
                : `Mọi chỉnh sửa được áp dụng trực tiếp trên toàn bộ ứng dụng và lưu cục bộ trên trình duyệt. Khi triển khai máy chủ sau này, tính năng dịch hàng loạt tự động sẽ kết nối qua ${AUTO_TRANSLATE_ADAPTER_STATUS.endpoint}.`}
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 shrink-0">
          <Globe className="w-4 h-4 text-[#102A43]" />
          <button
            type="button"
            onClick={() => setLang('vi')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
              lang === 'vi'
                ? 'bg-[#102A43] text-white'
                : 'bg-white border border-[#E2E8F0] text-[#475569]'
            }`}
          >
            {lang === 'en' ? 'Preview VI' : 'Xem tiếng Việt'}
          </button>
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
              lang === 'en'
                ? 'bg-[#102A43] text-white'
                : 'bg-white border border-[#E2E8F0] text-[#475569]'
            }`}
          >
            {lang === 'en' ? 'Preview EN' : 'Xem tiếng Anh'}
          </button>
        </div>
      </div>

      {/* Controls */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleAutoFill('vi', 'en')}
              className="h-9 px-3.5 rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {lang === 'en'
                ? 'Auto-fill missing EN (Demo)'
                : 'Tự động điền tiếng Anh còn thiếu'}
            </button>
            <button
              type="button"
              onClick={() => handleAutoFill('en', 'vi')}
              className="h-9 px-3.5 rounded-xl border border-[#00A982] text-[#007F64] hover:bg-[#E5F8F2] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {lang === 'en'
                ? 'Auto-fill missing VI (Demo)'
                : 'Tự động điền tiếng Việt còn thiếu'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="h-9 px-3 rounded-xl border border-[#E2E8F0] hover:bg-[#F5F7FA] text-xs font-medium text-[#102A43] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {lang === 'en' ? 'Export JSON' : 'Xuất tệp JSON'}
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-9 px-3 rounded-xl border border-[#E2E8F0] hover:bg-[#F5F7FA] text-xs font-medium text-[#102A43] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              {lang === 'en' ? 'Import JSON' : 'Nhập tệp JSON'}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={handleResetAll}
              className="h-9 px-3 rounded-xl border border-red-200 hover:bg-red-50 text-xs font-medium text-red-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {lang === 'en' ? 'Reset defaults' : 'Khôi phục mặc định'}
            </button>
          </div>
        </div>

        {(statusMessage || errorMessage) && (
          <div
            className={`px-3.5 py-2 rounded-xl text-xs flex items-center gap-2 ${
              errorMessage
                ? 'bg-red-50 text-red-700 border border-red-200'
                : 'bg-[#E5F8F2] text-[#007F64] border border-[#00A982]/25'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{errorMessage || statusMessage}</span>
          </div>
        )}

        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                lang === 'en'
                  ? 'Search by key, Vietnamese text, or English text...'
                  : 'Tìm theo mã khóa, nội dung tiếng Việt hoặc tiếng Anh...'
              }
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E2E8F0] bg-[#F5F7FA] text-sm focus:bg-white focus:border-[#00A982] focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: lang === 'en' ? 'All' : 'Tất cả' },
                { id: 'missing', label: lang === 'en' ? 'Missing' : 'Còn thiếu' },
                { id: 'overridden', label: lang === 'en' ? 'Edited' : 'Đã chỉnh sửa' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setFilterMode(btn.id)}
                className={`h-10 px-3 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  filterMode === btn.id
                    ? 'bg-[#102A43] text-white'
                    : 'bg-[#F5F7FA] text-[#475569] hover:text-[#102A43]'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* Inline Editor Table */}
        <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
          <table className="w-full min-w-[720px] text-xs">
            <thead className="bg-[#F5F7FA] text-[#64748B] border-b border-[#E2E8F0]">
              <tr>
                <th className="text-left px-3.5 py-2.5 font-semibold w-[22%]">
                  {lang === 'en' ? 'Key' : 'Mã khóa'}
                </th>
                <th className="text-left px-3.5 py-2.5 font-semibold w-[39%]">
                  {lang === 'en' ? 'Vietnamese' : 'Tiếng Việt'}
                </th>
                <th className="text-left px-3.5 py-2.5 font-semibold w-[39%]">
                  {lang === 'en' ? 'English' : 'Tiếng Anh'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filteredKeys.map((key) => {
                const viVal = resolveTranslationValue('vi', key, overrides);
                const enVal = resolveTranslationValue('en', key, overrides);
                const viEdited = Boolean(overrides.vi[key]?.trim());
                const enEdited = Boolean(overrides.en[key]?.trim());
                return (
                  <tr key={key} className="align-top hover:bg-[#F8FAFC]">
                    <td className="px-3.5 py-2.5 font-mono text-[11px] text-[#475569]">
                      <div>{key}</div>
                      {(viEdited || enEdited) && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-[#E5F8F2] text-[#007F64] font-sans text-[10px] font-semibold">
                          {lang === 'en' ? 'Edited' : 'Đã chỉnh'}
                        </span>
                      )}
                    </td>
                    <td className="px-3.5 py-2">
                      <input
                        type="text"
                        value={viVal}
                        onChange={(e) => updateOverride('vi', key, e.target.value)}
                        placeholder={FLAT_TRANSLATIONS.vi[key] || ''}
                        aria-label={`${key} (VI)`}
                        className="w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] focus:border-[#00A982] focus:outline-none"
                      />
                    </td>
                    <td className="px-3.5 py-2">
                      <input
                        type="text"
                        value={enVal}
                        onChange={(e) => updateOverride('en', key, e.target.value)}
                        placeholder={FLAT_TRANSLATIONS.en[key] || ''}
                        aria-label={`${key} (EN)`}
                        className="w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] focus:border-[#00A982] focus:outline-none"
                      />
                    </td>
                  </tr>
                );
              })}
              {filteredKeys.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-8 text-center text-[#64748B]">
                    {lang === 'en'
                      ? 'No translation keys match the current filter.'
                      : 'Không tìm thấy khóa ngôn ngữ phù hợp với bộ lọc hiện tại.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
