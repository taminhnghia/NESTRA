import { ArrowLeft, SearchX } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

export function NotFoundPage({ onGoHome }: { onGoHome: () => void }) {
  const { lang } = useLanguage();
  return (
    <div className="max-w-[640px] mx-auto px-4 py-20 text-center space-y-4">
      <div className="w-14 h-14 rounded-2xl bg-[#EEF4FC] text-[#0057C2] flex items-center justify-center mx-auto">
        <SearchX className="w-7 h-7" />
      </div>
      <h1 className="font-display text-3xl font-bold text-[#0F172A]">
        {lang === 'en' ? 'Page not found' : 'Không tìm thấy trang'}
      </h1>
      <p className="text-sm text-[#475569]">
        {lang === 'en'
          ? 'The link you visited does not exist or the listing has been removed.'
          : 'Đường dẫn bạn truy cập không tồn tại hoặc tin đăng đã được gỡ bỏ.'}
      </p>
      <button
        type="button"
        onClick={onGoHome}
        className="h-10 px-5 rounded-lg bg-[#0057C2] hover:bg-[#004299] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        {lang === 'en' ? 'Back to Home' : 'Quay về trang chủ'}
      </button>
    </div>
  );
}
