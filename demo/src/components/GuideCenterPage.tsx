import { useMemo, useState } from 'react';
import {
  Search,
  ChevronDown,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Phone,
  Mail,
} from 'lucide-react';
import {
  FAQ_ITEMS,
  GUIDE_TOPICS,
  type GuideAudience,
  type GuideTopic,
} from '../data/guideContent';
import { FAQ_ITEMS_EN, GUIDE_TOPICS_EN } from '../i18n/guideContentEn';
import { BRAND } from '../config/brand';
import { useLanguage } from '../contexts/LanguageContext';

interface GuideCenterPageProps {
  onBackHome: () => void;
  onAction: (action: NonNullable<GuideTopic['actionType']>) => void;
}

export function GuideCenterPage({ onBackHome, onAction }: GuideCenterPageProps) {
  const { lang, tr } = useLanguage();
  const topics = lang === 'en' ? GUIDE_TOPICS_EN : GUIDE_TOPICS;
  const faqs = lang === 'en' ? FAQ_ITEMS_EN : FAQ_ITEMS;

  const [audience, setAudience] = useState<GuideAudience>('tenant');
  const [query, setQuery] = useState('');
  const [selectedTopicId, setSelectedTopicId] = useState<string>(GUIDE_TOPICS[0].id);
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQ_ITEMS[0].id);

  const normalizedQuery = query.trim().toLowerCase();

  const visibleTopics = useMemo(() => {
    if (audience === 'faq') return [];
    return topics.filter((topic) => {
      if (topic.audience !== audience) return false;
      if (!normalizedQuery) return true;
      const haystack = [
        topic.title,
        topic.summary,
        topic.shortLabel,
        ...topic.steps.map((s) => `${s.title} ${s.detail}`),
        ...topic.tips,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [audience, normalizedQuery, topics]);

  const visibleFaqs = useMemo(() => {
    if (!normalizedQuery) return faqs;
    return faqs.filter((item) =>
      `${item.question} ${item.answer} ${item.category}`
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [normalizedQuery, faqs]);

  const activeTopic =
    visibleTopics.find((t) => t.id === selectedTopicId) || visibleTopics[0] || null;

  const handleSwitchAudience = (next: GuideAudience) => {
    setAudience(next);
    if (next !== 'faq') {
      const firstMatch = topics.find((t) => t.audience === next);
      if (firstMatch) setSelectedTopicId(firstMatch.id);
    }
  };

  return (
    <div className="bg-[#F5F7FA] min-h-[calc(100vh-4rem)]">
      {/* Compact Navy Hero Header */}
      <section className="bg-[#102A43] text-white py-12 md:py-16">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-sm text-white/80 hover:text-white transition-colors mb-6 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            {tr('Quay lại trang chủ', 'Back to home')}
          </button>

          <div className="max-w-2xl">
            <h1
              className="font-display font-bold tracking-tight text-balance leading-[1.18]"
              style={{ fontSize: 'clamp(1.85rem, 3.4vw, 2.75rem)' }}
            >
              {tr(`Trung tâm hướng dẫn ${BRAND.name}`, `${BRAND.name} Guide Center`)}
            </h1>
            <p className="mt-3 text-base text-white/85 leading-relaxed">
              {tr(
                'Cẩm nang từng bước giúp người thuê tìm phòng an toàn, sử dụng tìm trọ tự động và hỗ trợ chủ trọ đăng tin minh bạch, hiệu quả.',
                'Step-by-step guides to help renters search safely, automate alerts, and help hosts publish transparent listings.'
              )}
            </p>
          </div>

          <div className="mt-7 max-w-xl relative">
            <Search
              className="w-4 h-4 text-[#64748B] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr(
                'Tìm hướng dẫn đăng tin, tìm tự động, đặt cọc...',
                'Search posting, alerts, deposits, safety...'
              )}
              aria-label={tr('Tìm kiếm trong trung tâm hướng dẫn', 'Search the guide center')}
              className="w-full h-12 pl-11 pr-4 rounded-xl bg-white text-[#0F172A] placeholder:text-[#64748B] text-sm shadow-lg shadow-black/10 focus:outline-none focus:ring-2 focus:ring-[#00A982]"
            />
          </div>
        </div>
      </section>

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 md:py-14 space-y-8">
        {/* Segmented Audience Switch */}
        <div
          role="tablist"
          aria-label={tr('Chọn nhóm hướng dẫn', 'Select guide audience')}
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-white border border-[#E2E8F0] rounded-xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={audience === 'tenant'}
            onClick={() => handleSwitchAudience('tenant')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              audience === 'tenant'
                ? 'bg-[#102A43] text-white'
                : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
            }`}
          >
            {tr('Dành cho người thuê', 'For renters')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={audience === 'landlord'}
            onClick={() => handleSwitchAudience('landlord')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              audience === 'landlord'
                ? 'bg-[#102A43] text-white'
                : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
            }`}
          >
            {tr('Dành cho chủ trọ', 'For hosts')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={audience === 'faq'}
            onClick={() => handleSwitchAudience('faq')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              audience === 'faq'
                ? 'bg-[#102A43] text-white'
                : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
            }`}
          >
            {tr('Câu hỏi thường gặp', 'FAQs')}
          </button>
        </div>

        {audience !== 'faq' ? (
          visibleTopics.length > 0 && activeTopic ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-white border border-[#E2E8F0] rounded-2xl p-3">
                <div className="px-3 py-2 text-xs font-semibold text-[#64748B]">
                  {audience === 'tenant'
                    ? tr('Chủ đề cho người thuê', 'Renter topics')
                    : tr('Chủ đề cho chủ trọ', 'Host topics')}
                </div>
                <nav className="space-y-1">
                  {visibleTopics.map((topic, index) => {
                    const isActive = activeTopic.id === topic.id;
                    return (
                      <button
                        key={topic.id}
                        type="button"
                        onClick={() => setSelectedTopicId(topic.id)}
                        className={`w-full text-left px-3.5 py-3 rounded-xl text-sm transition-colors flex items-start gap-2.5 cursor-pointer ${
                          isActive
                            ? 'bg-[#E5F8F2] text-[#007F64] font-semibold'
                            : 'text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                        }`}
                      >
                        <span className="tabular-nums text-xs mt-0.5 opacity-75 shrink-0">
                          0{index + 1}.
                        </span>
                        <span className="leading-snug">{topic.shortLabel}</span>
                      </button>
                    );
                  })}
                </nav>
              </aside>

              <article className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 space-y-8">
                <header className="pb-6 border-b border-[#E2E8F0]">
                  <div className="text-xs text-[#64748B] mb-2">
                    {audience === 'tenant' ? tr('Người thuê', 'Renter') : tr('Chủ trọ', 'Host')} · {activeTopic.readTime}
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] leading-snug text-balance">
                    {activeTopic.title}
                  </h2>
                  <p className="mt-3 text-[15px] text-[#475569] leading-relaxed">
                    {activeTopic.summary}
                  </p>
                </header>

                <div className="space-y-5">
                  {activeTopic.steps.map((step, idx) => (
                    <div
                      key={step.title}
                      className="flex items-start gap-4 pb-5 border-b border-[#F1F5F9] last:border-b-0 last:pb-0"
                    >
                      <div className="w-8 h-8 rounded-full bg-[#E5F8F2] text-[#007F64] font-display font-bold text-sm flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                        {idx + 1}
                      </div>
                      <div>
                        <h3 className="text-[16px] font-semibold text-[#0F172A]">
                          {step.title}
                        </h3>
                        <p className="mt-1.5 text-[15px] text-[#475569] leading-relaxed">
                          {step.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl p-5">
                  <h3 className="text-sm font-semibold text-[#0F172A] mb-3">
                    {tr('Lưu ý quan trọng để thao tác hiệu quả', 'Key tips for best results')}
                  </h3>
                  <ul className="space-y-2.5 text-sm text-[#334155]">
                    {activeTopic.tips.map((tip) => (
                      <li key={tip} className="flex items-start gap-2.5">
                        <CheckCircle2
                          className="w-4 h-4 text-[#00A982] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span className="leading-relaxed">{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {activeTopic.actionLabel && activeTopic.actionType && (
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8F0]">
                    <span className="text-sm text-[#64748B]">
                      {tr(`Sẵn sàng áp dụng ngay trên ${BRAND.name}?`, `Ready to try it on ${BRAND.name}?`)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onAction(activeTopic.actionType!)}
                      className="h-11 px-5 rounded-xl bg-[#FF6846] hover:bg-[#E25334] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {activeTopic.actionLabel}
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </article>
            </div>
          ) : (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-12 text-center">
              <p className="text-base font-semibold text-[#0F172A]">
                {tr(`Không tìm thấy mục hướng dẫn khớp với “${query}”`, `No guide articles matched “${query}”`)}
              </p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="mt-4 h-10 px-4 rounded-lg bg-[#00A982] text-white text-sm font-medium cursor-pointer"
              >
                {tr('Xóa từ khóa tìm kiếm', 'Clear search')}
              </button>
            </div>
          )
        ) : (
          <div className="max-w-3xl space-y-3">
            {visibleFaqs.length > 0 ? (
              visibleFaqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div
                    key={faq.id}
                    className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      aria-expanded={isOpen}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                    >
                      <div>
                        <div className="text-xs text-[#64748B] mb-1">{faq.category}</div>
                        <div className="text-[15px] font-semibold text-[#0F172A] leading-snug">
                          {faq.question}
                        </div>
                      </div>
                      <ChevronDown
                        className={`w-5 h-5 text-[#64748B] shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#00A982]' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-5 pt-1 text-[15px] text-[#475569] leading-relaxed border-t border-[#F1F5F9]">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="bg-white border border-[#E2E8F0] rounded-2xl p-10 text-center">
                <p className="text-sm text-[#475569]">
                  {tr('Không tìm thấy câu hỏi phù hợp với từ khóa của bạn.', 'No FAQs matched your search.')}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Support contact strip */}
        <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h2 className="font-display text-xl font-bold text-[#0F172A]">
              {tr('Vẫn cần hỗ trợ trực tiếp?', 'Still need direct support?')}
            </h2>
            <p className="mt-1.5 text-sm text-[#475569]">
              {tr(
                `Đội ngũ ${BRAND.name} sẵn sàng giải đáp thắc mắc về tin đăng, lịch hẹn hoặc xác thực phòng trọ.`,
                `The ${BRAND.name} team is here to help with listings, viewings, and verification.`
              )}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium text-[#0F172A]">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Phone className="w-4 h-4 text-[#00A982]" aria-hidden="true" />
                {BRAND.hotline}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-[#00A982]" aria-hidden="true" />
                {BRAND.supportEmail}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onBackHome}
              className="h-11 px-5 rounded-xl border border-[#E2E8F0] hover:bg-[#F8FAFC] text-sm font-medium text-[#334155] transition-colors cursor-pointer whitespace-nowrap"
            >
              {tr('Về trang chủ tìm trọ', 'Back to listings')}
            </button>
            <button
              type="button"
              onClick={() => onAction('post-listing')}
              className="h-11 px-5 rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {tr('Đăng tin miễn phí', 'Post free listing')}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
