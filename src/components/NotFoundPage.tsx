import { ArrowLeft, SearchX } from 'lucide-react';

export function NotFoundPage({ onGoHome }: { onGoHome: () => void }) {
  return (
    <div className="max-w-[640px] mx-auto px-4 py-20 text-center space-y-4">
      <div className="w-14 h-14 rounded-2xl bg-[#EEF4FC] text-[#0057C2] flex items-center justify-center mx-auto">
        <SearchX className="w-7 h-7" />
      </div>
      <h1 className="font-display text-3xl font-bold text-[#0F172A]">Không tìm thấy trang</h1>
      <p className="text-sm text-[#475569]">
        Đường dẫn bạn truy cập không tồn tại hoặc tin đăng đã được gỡ bỏ.
      </p>
      <button
        type="button"
        onClick={onGoHome}
        className="h-10 px-5 rounded-lg bg-[#0057C2] hover:bg-[#004299] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Quay về trang chủ
      </button>
    </div>
  );
}
