import { Bell, CheckCheck } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';

export function NotificationsCenterPage() {
  const { db, currentUser, readNotification, readAllNotifications } = useAppStore();
  const { lang, tr } = useLanguage();

  const items = db.notifications
    .filter((n) => n.recipientUserId === '*' || n.recipientUserId === currentUser.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const unread = items.filter((n) => !n.read).length;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
            NESTRA Notifications • V1.5
          </span>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-extrabold text-slate-900">
            <Bell className="h-6 w-6 text-brand-primary" />
            {tr('Trung tâm thông báo', 'Notifications Center')}
          </h1>
        </div>
        {unread > 0 && (
          <button
            type="button"
            onClick={readAllNotifications}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white"
          >
            <CheckCheck className="h-4 w-4" /> {tr('Đánh dấu đã đọc tất cả', 'Mark all read')} ({unread})
          </button>
        )}
      </div>

      <div className="space-y-2.5">
        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            {tr('Không có thông báo nào cho tài khoản hiện tại.', 'No notifications for this account.')}
          </div>
        ) : (
          items.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => !n.read && readNotification(n.id)}
              className={`w-full rounded-2xl border p-4 text-left transition ${
                n.read ? 'border-slate-200 bg-white' : 'border-brand-primary/30 bg-brand-primary-light'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-extrabold text-slate-900">{n.title}</p>
                <span className="text-[11px] text-slate-500">
                  {new Date(n.createdAt).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US')}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-700">{n.message}</p>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
