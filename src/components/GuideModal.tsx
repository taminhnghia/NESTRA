import { useEffect } from 'react';
import { X, CheckCircle2 } from 'lucide-react';
import type { RentalGuideArticle } from '../types/rental';

interface GuideModalProps {
  article: RentalGuideArticle | null;
  onClose: () => void;
}

export function GuideModal({ article, onClose }: GuideModalProps) {
  useEffect(() => {
    if (!article) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [article, onClose]);

  if (!article) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-4 shrink-0">
          <div className="text-xs text-[#64748B]">
            {article.category} · {article.readTime} · {article.publishedDate}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bài viết"
            className="w-9 h-9 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center text-[#334155] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <article className="overflow-y-auto flex-1 p-6 sm:p-8 space-y-5">
          <h2
            id="guide-modal-title"
            className="font-display text-2xl font-bold text-[#0F172A] leading-snug text-balance"
          >
            {article.title}
          </h2>
          <p className="text-[15px] text-[#475569] leading-relaxed font-medium">
            {article.excerpt}
          </p>

          <div className="space-y-4 pt-2 text-[15px] text-[#334155] leading-relaxed">
            {article.paragraphs.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>

          <div className="mt-6 p-5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl">
            <h3 className="text-sm font-semibold text-[#0F172A] mb-3">
              Danh sách kiểm tra nhanh
            </h3>
            <ul className="space-y-2.5 text-sm text-[#334155]">
              {article.checklist.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#0057C2] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </article>
      </div>
    </div>
  );
}
