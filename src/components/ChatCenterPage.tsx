import { useMemo, useState } from 'react';
import {
  MessageSquare,
  Send,
  Search,
  Archive,
  Ban,
  ShieldAlert,
  Paperclip,
  ArrowLeft,
  Info,
} from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { CHAT_QUICK_REPLIES, type ChatCardKind } from '../types/v15';
import {
  blockConversation,
  canAccessConversation,
  markConversationRead,
  reportConversation,
  sendChatMessage,
  toggleArchiveConversation,
} from '../services/chatService';
import { calculateRoomTrueCost } from '../services/costCalculatorService';
import { formatCurrencyLocalized } from '../i18n/content';

export function ChatCenterPage({
  conversationId,
  onNavigate,
}: {
  conversationId?: string;
  onNavigate?: (path: string) => void;
}) {
  const { db, currentUser, commitDbState, showToast } = useAppStore();
  const { lang, tr } = useLanguage();

  const [query, setQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [activeId, setActiveId] = useState<string>(conversationId || '');
  const [draft, setDraft] = useState('');

  const myConversations = useMemo(() => {
    const list = (db.conversations || []).filter((c) => canAccessConversation(c, currentUser));
    return list
      .filter((c) => {
        const archived = c.archivedByUserIds.includes(currentUser.id);
        if (showArchived ? !archived : archived) return false;
        if (!query.trim()) return true;
        const q = query.toLowerCase();
        return (
          c.subject.toLowerCase().includes(q) ||
          c.lastMessageText.toLowerCase().includes(q) ||
          Object.values(c.participantNames).some((n) => n.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
  }, [db.conversations, currentUser, showArchived, query]);

  const activeConv = useMemo(
    () =>
      myConversations.find((c) => c.id === activeId) ||
      (conversationId ? (db.conversations || []).find((c) => c.id === conversationId && canAccessConversation(c, currentUser)) : undefined) ||
      myConversations[0],
    [myConversations, activeId, conversationId, db.conversations, currentUser]
  );

  const messages = useMemo(
    () =>
      activeConv
        ? (db.chatMessages || [])
            .filter((m) => m.conversationId === activeConv.id)
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        : [],
    [db.chatMessages, activeConv]
  );

  const handleSelectConv = (id: string) => {
    setActiveId(id);
    const next = markConversationRead(db, currentUser, id);
    if (next !== db) commitDbState(next);
    onNavigate?.(`/tin-nhan/${id}`);
  };

  const handleSend = (text: string, card?: { kind: ChatCardKind; entityId: string; title: string; subtitle?: string; priceLabel?: string }) => {
    if (!activeConv) return;
    const res = sendChatMessage(db, currentUser, activeConv.id, text, card);
    if (!res.ok) {
      showToast(res.error, 'info');
      return;
    }
    commitDbState(res.nextState);
    setDraft('');
  };

  const handleAttachListingCard = () => {
    if (!activeConv?.listingId) {
      showToast(tr('Hội thoại này chưa gắn tin đăng.', 'No listing linked to this thread.'), 'info');
      return;
    }
    const lst = db.listings.find((l) => l.id === activeConv.listingId);
    const rm = activeConv.roomId ? db.rooms.find((r) => r.id === activeConv.roomId) : undefined;
    if (!lst || !rm) return;
    const cost = calculateRoomTrueCost(rm, {
      occupants: 1,
      motorbikes: 1,
      electricityKwh: 90,
      waterM3: 3,
      hasAC: rm.amenities.includes('dieu-hoa'),
    });
    handleSend(tr('Đính kèm ước tính tổng chi phí thực tế:', 'Attached True Cost breakdown:'), {
      kind: 'COST_BREAKDOWN',
      entityId: rm.id,
      title: `${lst.title} (${rm.code})`,
      subtitle: tr(
        `Chưa rõ: ${cost.unknownFeeLabels.length} khoản`,
        `Unknown fees: ${cost.unknownFeeLabels.length}`
      ),
      priceLabel: `${formatCurrencyLocalized(cost.monthlyEstimatedTotal, lang)}/${tr('tháng', 'mo')}`,
    });
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
            NESTRA Chat • V1.5 (Demo Local)
          </span>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
            <MessageSquare className="h-6 w-6 text-brand-primary" />
            {tr('Tin nhắn & trao đổi thuê phòng', 'Messages & Inquiry Center')}
          </h1>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-800 border border-amber-200">
          <Info className="h-3.5 w-3.5 shrink-0" />
          {tr(
            'Chế độ Demo lưu cục bộ trên trình duyệt — chưa đồng bộ realtime đa thiết bị. Đổi vai trò ở Demo Center để đóng vai 2 phía.',
            'Demo mode stores messages locally (not multi-device realtime). Switch role in Demo Center to reply as the other party.'
          )}
        </div>
      </div>

      <div className="grid min-h-[560px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs md:grid-cols-3">
        {/* Thread List */}
        <aside className="flex flex-col border-b border-slate-200 md:border-b-0 md:border-r">
          <div className="border-b border-slate-100 p-3 space-y-2">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tr('Tìm hội thoại...', 'Search threads...')}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-brand-primary"
              />
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setShowArchived(false)}
                className={`flex-1 rounded-lg py-1 text-[11px] font-bold ${!showArchived ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}
              >
                {tr('Hộp thư', 'Inbox')}
              </button>
              <button
                type="button"
                onClick={() => setShowArchived(true)}
                className={`flex-1 rounded-lg py-1 text-[11px] font-bold ${showArchived ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}
              >
                {tr('Lưu trữ', 'Archived')}
              </button>
            </div>
          </div>

          <div className="flex-1 divide-y divide-slate-100 overflow-y-auto max-h-[480px]">
            {myConversations.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">
                {tr('Không có hội thoại nào cho vai trò hiện tại.', 'No conversations for the current role.')}
              </p>
            ) : (
              myConversations.map((c) => {
                const otherId = c.participantUserIds.find((id) => id !== currentUser.id) || c.participantUserIds[0];
                const unread = c.unreadByUserId[currentUser.id] || 0;
                const isSelected = activeConv?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectConv(c.id)}
                    className={`w-full px-3.5 py-3 text-left transition ${isSelected ? 'bg-brand-primary-light' : 'hover:bg-slate-50'}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-extrabold text-slate-900">
                        {c.participantNames[otherId] || otherId}
                      </span>
                      {unread > 0 && (
                        <span className="rounded-full bg-brand-primary px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {unread}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-600">{c.subject}</p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-400">{c.lastMessageText}</p>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Active Conversation */}
        <section className="flex flex-col md:col-span-2">
          {!activeConv ? (
            <div className="flex flex-1 items-center justify-center p-10 text-sm text-slate-400">
              {tr('Chọn một hội thoại để bắt đầu trao đổi.', 'Select a conversation to start messaging.')}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {onNavigate && (
                      <button type="button" onClick={() => onNavigate('/tin-nhan')} className="md:hidden">
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                    )}
                    <h2 className="truncate text-sm font-extrabold text-slate-900">{activeConv.subject}</h2>
                    {activeConv.isDemo && (
                      <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">DEMO</span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {Object.values(activeConv.participantNames).join(' ↔ ')}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title={tr('Lưu trữ', 'Archive')}
                    onClick={() => commitDbState(toggleArchiveConversation(db, currentUser, activeConv.id), tr('Đã cập nhật lưu trữ.', 'Archive updated.'))}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                  >
                    <Archive className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title={tr('Chặn', 'Block')}
                    onClick={() => commitDbState(blockConversation(db, currentUser, activeConv.id), tr('Đã chặn hội thoại.', 'Conversation blocked.'))}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:text-rose-600"
                  >
                    <Ban className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title={tr('Báo cáo', 'Report')}
                    onClick={() => commitDbState(reportConversation(db, currentUser, activeConv.id), tr('Đã ghi nhận báo cáo.', 'Report recorded.'))}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:text-amber-600"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto p-4 max-h-[380px] bg-slate-50/60">
                {messages.map((m) => {
                  const mine = m.senderUserId === currentUser.id;
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs shadow-xs ${
                          mine ? 'bg-brand-primary text-white' : 'bg-white border border-slate-200 text-slate-800'
                        }`}
                      >
                        <p className={`text-[10px] font-bold mb-0.5 ${mine ? 'text-white/80' : 'text-slate-500'}`}>
                          {m.senderName}
                        </p>
                        <p className="whitespace-pre-wrap">{m.text}</p>
                        {m.card && (
                          <div className={`mt-2 rounded-xl p-2.5 text-[11px] ${mine ? 'bg-white/15 text-white' : 'bg-slate-50 text-slate-800 border border-slate-200'}`}>
                            <p className="font-bold">{m.card.title}</p>
                            {m.card.subtitle && <p className="opacity-80">{m.card.subtitle}</p>}
                            {m.card.priceLabel && <p className="mt-0.5 font-extrabold">{m.card.priceLabel}</p>}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Quick replies */}
              <div className="flex gap-1.5 overflow-x-auto border-t border-slate-100 bg-white px-3 py-2">
                {CHAT_QUICK_REPLIES.map((qr) => (
                  <button
                    key={qr.id}
                    type="button"
                    onClick={() => handleSend(lang === 'vi' ? qr.vi : qr.en)}
                    className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-brand-primary-light hover:text-brand-primary"
                  >
                    {lang === 'vi' ? qr.vi : qr.en}
                  </button>
                ))}
              </div>

              {/* Composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend(draft);
                }}
                className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
              >
                <button
                  type="button"
                  onClick={handleAttachListingCard}
                  title={tr('Đính kèm bảng chi phí thực tế', 'Attach True Cost card')}
                  className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                >
                  <Paperclip className="h-4 w-4" />
                </button>
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={tr('Nhập tin nhắn...', 'Type a message...')}
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-primary"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-xs font-bold text-white hover:bg-brand-primary-hover"
                >
                  <Send className="h-3.5 w-3.5" /> {tr('Gửi', 'Send')}
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
