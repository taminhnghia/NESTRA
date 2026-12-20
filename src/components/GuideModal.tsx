import { useEffect } from 'react';
import { X, CheckCircle2 } from 'lucide-react';
import type { RentalGuideArticle } from '../types/rental';
import { useLanguage } from '../contexts/LanguageContext';
import { getLocalizedGuide } from '../i18n/content';

const GUIDE_DETAIL_EN: Record<string, { paragraphs: string[]; checklist: string[] }> = {
  'guide-1': {
    paragraphs: [
      'Before transferring any security deposit, always read the rental agreement carefully. Verify the landlord’s identity, property address, lease duration, monthly rent, and exact payment due date.',
      'Check every utility clause including electricity rate per kWh, water rate per m³ or per person, internet fee, motorbike parking, waste collection, and building management charges.',
      'Confirm the minimum notice period before moving out (typically 30 days) and the exact conditions for receiving a full deposit refund upon handover.',
    ],
    checklist: [
      'Verify landlord ID or legal authorization letter',
      'Write exact electricity, water, and service rates into the contract',
      'Record initial meter readings and take photos together',
      'Confirm deposit refund timeline and wear-and-tear rules',
    ],
  },
  'guide-2': {
    paragraphs: [
      'Be cautious of listings priced far below the neighborhood average with overly polished studio photos. Always insist on viewing the exact unit in person before paying.',
      'Never transfer a holding deposit solely over messaging apps without inspecting the room, checking access security, and confirming who manages the building.',
    ],
    checklist: [
      'Compare rent with nearby listings in the same district',
      'Confirm building access hours, CCTV, and fire exits on-site',
      'Only pay deposits with a signed receipt or contract',
    ],
  },
  'guide-3': {
    paragraphs: [
      'Headline base rent rarely tells the full story. Add electricity, water, internet, parking, trash, and shared cleaning fees to calculate your true monthly budget.',
      'Use NESTRA’s built-in monthly cost calculator to compare units fairly based on your actual occupant count and estimated utility consumption.',
    ],
    checklist: [
      'Multiply estimated kWh by the listed electricity tariff',
      'Confirm whether water is billed per person or per m³',
      'Include motorbike parking and shared service charges',
    ],
  },
};

interface GuideModalProps {
  article: RentalGuideArticle | null;
  onClose: () => void;
}

export function GuideModal({ article, onClose }: GuideModalProps) {
  const { lang, tr } = useLanguage();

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

  const localized = getLocalizedGuide(article, lang);
  const enExtra = lang === 'en' ? GUIDE_DETAIL_EN[article.id] : undefined;
  const paragraphs = enExtra?.paragraphs || article.paragraphs;
  const checklist = enExtra?.checklist || article.checklist;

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
            {localized.category} · {localized.readTime} · {article.publishedDate}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Đóng bài viết', 'Close article')}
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
            {localized.title}
          </h2>
          <p className="text-[15px] text-[#475569] leading-relaxed font-medium">
            {localized.excerpt}
          </p>

          <div className="space-y-4 pt-2 text-[15px] text-[#334155] leading-relaxed">
            {paragraphs.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>

          <div className="mt-6 p-5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl">
            <h3 className="text-sm font-semibold text-[#0F172A] mb-3">
              {tr('Danh sách kiểm tra nhanh', 'Quick checklist')}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#334155]">
              {checklist.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#00A982] shrink-0 mt-0.5" aria-hidden="true" />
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
