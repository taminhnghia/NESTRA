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
import { BRAND } from '../config/brand';

interface GuideCenterPageProps {
  onBackHome: () => void;
  onAction: (action: NonNullable<GuideTopic['actionType']>) => void;
}

export function GuideCenterPage({ onBackHome, onAction }: GuideCenterPageProps) {
  const [audience, setAudience] = useState<GuideAudience>('tenant');
  const [query, setQuery] = useState('');
  const [selectedTopicId, setSelectedTopicId] = useState<string>(GUIDE_TOPICS[0].id);
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQ_ITEMS[0].id);

  const normalizedQuery = query.trim().toLowerCase();

  const visibleTopics = useMemo(() => {
    if (audience === 'faq') return [];
    return GUIDE_TOPICS.filter((topic) => {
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
  }, [audience, normalizedQuery]);

  const visibleFaqs = useMemo(() => {
    if (!normalizedQuery) return FAQ_ITEMS;
    return FAQ_ITEMS.filter((item) =>
      `${item.question} ${item.answer} ${item.category}`
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  const activeTopic =
    visibleTopics.find((t) => t.id === selectedTopicId) || visibleTopics[0] || null;

  const handleSwitchAudience = (next: GuideAudience) => {
    setAudience(next);
    if (next !== 'faq') {
      const firstMatch = GUIDE_TOPICS.find((t) => t.audience === next);
      if (firstMatch) setSelectedTopicId(firstMatch.id);
    }
  };

  return (
    <div className="bg-[#F6F8FB] min-h-[calc(100vh-4rem)]">
      {/* Compact Cobalt Hero Header */}
      <section className="bg-gradient-to-br from-[#0057C2] to-[#0B2545] text-white py-12 md:py-16">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-sm text-white/80 hover:text-white transition-colors mb-6 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Quay lại trang chủ
          </button>

          <div className="max-w-2xl">
            <h1
              className="font-display font-bold tracking-tight text-balance leading-[1.18]"
              style={{ fontSize: 'clamp(1.85rem, 3.4vw, 2.75rem)' }}
            >
              Trung tâm hướng dẫn {BRAND.name}
            </h1>
            <p className="mt-3 text-base text-white/85 leading-relaxed">
              Cẩm nang từng bước giúp người thuê tìm phòng an toàn, sử dụng Tìm trọ tự động và hỗ trợ chủ trọ đăng tin minh bạch, hiệu quả.
            </p>
          </div>

          {/* Search box */}
          <div className="mt-7 max-w-xl relative">
            <Search
              className="w-4 h-4 text-[#64748B] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm hướng dẫn đăng tin, tìm trọ tự động, đặt cọc..."
              aria-label="Tìm kiếm trong trung tâm hướng dẫn"
              className="w-full h-12 pl-11 pr-4 rounded-xl bg-white text-[#0F172A] placeholder:text-[#64748B] text-sm shadow-lg shadow-black/10 focus:outline-none focus:ring-2 focus:ring-[#F25C05]"
            />
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 md:py-14 space-y-8">
        {/* Segmented Audience Switch */}
        <div
          role="tablist"
          aria-label="Chọn nhóm hướng dẫn"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-white border border-[#E2E8F0] rounded-xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={audience === 'tenant'}
            onClick={() => handleSwitchAudience('tenant')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              audience === 'tenant'
                ? 'bg-[#0057C2] text-white'
                : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
            }`}
          >
            Dành cho người thuê
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={audience === 'landlord'}
            onClick={() => handleSwitchAudience('landlord')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              audience === 'landlord'
                ? 'bg-[#0057C2] text-white'
                : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
            }`}
          >
            Dành cho chủ trọ
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={audience === 'faq'}
            onClick={() => handleSwitchAudience('faq')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              audience === 'faq'
                ? 'bg-[#0057C2] text-white'
                : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
            }`}
          >
            Câu hỏi thường gặp
          </button>
        </div>

        {/* Documentation view for Tenant / Landlord */}
        {audience !== 'faq' ? (
          visibleTopics.length > 0 && activeTopic ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left topic navigation */}
              <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-white border border-[#E2E8F0] rounded-2xl p-3">
                <div className="px-3 py-2 text-xs font-semibold text-[#64748B]">
                  {audience === 'tenant' ? 'Chủ đề cho người thuê' : 'Chủ đề cho chủ trọ'}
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
                            ? 'bg-[#EEF4FC] text-[#0057C2] font-semibold'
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

              {/* Right article body */}
              <article className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 space-y-8">
                <header className="pb-6 border-b border-[#E2E8F0]">
                  <div className="text-xs text-[#64748B] mb-2">
                    {audience === 'tenant' ? 'Người thuê' : 'Chủ trọ'} · {activeTopic.readTime}
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] leading-snug text-balance">
                    {activeTopic.title}
                  </h2>
                  <p className="mt-3 text-[15px] text-[#475569] leading-relaxed">
                    {activeTopic.summary}
                  </p>
                </header>

                {/* Numbered steps */}
                <div className="space-y-5">
                  {activeTopic.steps.map((step, idx) => (
                    <div
                      key={step.title}
                      className="flex items-start gap-4 pb-5 border-b border-[#F1F5F9] last:border-b-0 last:pb-0"
                    >
                      <div className="w-8 h-8 rounded-full bg-[#EEF4FC] text-[#0057C2] font-display font-bold text-sm flex items-center justify-center shrink-0 tabular-nums mt-0.5">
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

                {/* Practical tips */}
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-5">
                  <h3 className="text-sm font-semibold text-[#0F172A] mb-3">
                    Lưu ý quan trọng để thao tác hiệu quả
                  </h3>
                  <ul className="space-y-2.5 text-sm text-[#334155]">
                    {activeTopic.tips.map((tip) => (
                      <li key={tip} className="flex items-start gap-2.5">
                        <CheckCircle2
                          className="w-4 h-4 text-[#0057C2] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span className="leading-relaxed">{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Direct contextual action */}
                {activeTopic.actionLabel && activeTopic.actionType && (
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8F0]">
                    <span className="text-sm text-[#64748B]">
                      Sẵn sàng áp dụng ngay trên {BRAND.name}?
                    </span>
                    <button
                      type="button"
                      onClick={() => onAction(activeTopic.actionType!)}
                      className="h-11 px-5 rounded-xl bg-[#F25C05] hover:bg-[#D44E00] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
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
                Không tìm thấy mục hướng dẫn khớp với “{query}”
              </p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="mt-4 h-10 px-4 rounded-lg bg-[#0057C2] text-white text-sm font-medium cursor-pointer"
              >
                Xóa từ khóa tìm kiếm
              </button>
            </div>
          )
        ) : (
          /* FAQ Accordion View */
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
                          isOpen ? 'rotate-180 text-[#0057C2]' : ''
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
                  Không tìm thấy câu hỏi phù hợp với từ khóa của bạn.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Support contact strip */}
        <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h2 className="font-display text-xl font-bold text-[#0F172A]">
              Vẫn cần hỗ trợ trực tiếp?
            </h2>
            <p className="mt-1.5 text-sm text-[#475569]">
              Đội ngũ {BRAND.name} sẵn sàng giải đáp thắc mắc về tin đăng, lịch hẹn hoặc xác thực phòng trọ.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium text-[#0F172A]">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Phone className="w-4 h-4 text-[#0057C2]" aria-hidden="true" />
                {BRAND.hotline}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-[#0057C2]" aria-hidden="true" />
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
              Về trang chủ tìm trọ
            </button>
            <button
              type="button"
              onClick={() => onAction('post-listing')}
              className="h-11 px-5 rounded-xl bg-[#0057C2] hover:bg-[#004299] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Đăng tin miễn phí
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
