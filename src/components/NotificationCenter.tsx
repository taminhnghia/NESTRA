import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { getNotificationsForUser } from '../services/notificationService';
import { formatRelativeTimeVi } from '../utils/slug';

export function NotificationCenter({ onNavigatePath }: { onNavigatePath: (path: string) => void }) {
  const { db, currentUser, readNotification, readAllNotifications } = useAppStore();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const panelRef = useRef<HTMLDivElement>(null);

  const items = getNotificationsForUser(db, currentUser);
  const unreadCount = items.filter((i) => !i.read).length;
  const visible = filter === 'unread' ? items.filter((i) => !i.read) : items;

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Thông báo"
        aria-expanded={open}
        className="relative w-10 h-10 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center text-[#334155] transition-colors cursor-pointer"
      >
        <Bell className="w-[18px] h-[18px]" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#F25C05] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-[68px] sm:top-12 sm:w-96 bg-white border border-[#E2E8F0] rounded-2xl shadow-xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#0F172A]">
              Thông báo ({unreadCount} chưa đọc)
            </h2>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={readAllNotifications}
                className="text-xs font-medium text-[#0057C2] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Đọc tất cả
              </button>
            )}
          </div>

          <div className="px-4 py-2 border-b border-[#F1F5F9] flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                filter === 'all' ? 'bg-[#EEF4FC] text-[#0057C2]' : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Tất cả ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                filter === 'unread' ? 'bg-[#EEF4FC] text-[#0057C2]' : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Chưa đọc ({unreadCount})
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[#F1F5F9]">
            {visible.length > 0 ? (
              visible.slice(0, 15).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    readNotification(item.id);
                    if (item.linkPath) onNavigatePath(item.linkPath);
                    setOpen(false);
                  }}
                  className={`w-full text-left px-4 py-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer ${
                    item.read ? 'bg-white' : 'bg-[#EEF4FC]/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className={`text-xs ${item.read ? 'font-medium text-[#334155]' : 'font-semibold text-[#0F172A]'}`}>
                      {item.title}
                    </span>
                    {!item.read && <span className="w-2 h-2 rounded-full bg-[#0057C2] shrink-0 mt-1" />}
                  </div>
                  <p className="mt-1 text-xs text-[#64748B] line-clamp-2">{item.message}</p>
                  <div className="mt-1 text-[11px] text-[#94A3B8]">
                    {formatRelativeTimeVi(item.createdAt)}
                  </div>
                </button>
              ))
            ) : (
              <div className="py-10 px-4 text-center text-xs text-[#64748B]">
                Không có thông báo nào.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
