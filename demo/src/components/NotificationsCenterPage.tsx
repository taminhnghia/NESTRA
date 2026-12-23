import { useMemo, useState } from 'react';
import { Archive, ArchiveRestore, Bell, CheckCheck, ExternalLink, Info, Settings2 } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { NOTIFICATION_GROUP_META, type NotificationGroupKey } from '../types/v16';
import {
  getNotificationsForUser,
  getUserNotificationPreference,
  inferNotificationGroup,
  saveUserNotificationPreference,
  toggleArchiveNotification,
} from '../services/notificationService';

type NotifTab = 'INBOX' | 'ARCHIVED' | 'PREFERENCES';

export function NotificationsCenterPage({ onNavigate }: { onNavigate?: (path: string) => void }) {
  const { db, currentUser, readNotification, readAllNotifications, commitDbState, showToast } = useAppStore();
  const { lang, tr } = useLanguage();

  const [tab, setTab] = useState<NotifTab>('INBOX');
  const [groupFilter, setGroupFilter] = useState<NotificationGroupKey | 'ALL'>('ALL');

  const prefs = useMemo(() => getUserNotificationPreference(db, currentUser.id), [db, currentUser.id]);

  const allVisible = useMemo(
    () =>
      getNotificationsForUser(db, currentUser, {
        includeArchived: true,
        groupKey: groupFilter,
      }),
    [db, currentUser, groupFilter]
  );

  const inboxItems = useMemo(() => allVisible.filter((n) => !n.archived), [allVisible]);
  const archivedItems = useMemo(() => allVisible.filter((n) => Boolean(n.archived)), [allVisible]);
  const activeItems = tab === 'ARCHIVED' ? archivedItems : inboxItems;
  const unread = inboxItems.filter((n) => !n.read).length;

  const groupMetaMap = useMemo(() => {
    const map = new Map<NotificationGroupKey, { vi: string; en: string }>();
    for (const meta of NOTIFICATION_GROUP_META) map.set(meta.key, { vi: meta.vi, en: meta.en });
    return map;
  }, []);

  const handleToggleMuteGroup = (groupKey: NotificationGroupKey) => {
    const isMuted = prefs.mutedGroups.includes(groupKey);
    const nextMuted = isMuted
      ? prefs.mutedGroups.filter((g) => g !== groupKey)
      : [...prefs.mutedGroups, groupKey];
    commitDbState(
      saveUserNotificationPreference(db, currentUser.id, { mutedGroups: nextMuted }),
      tr('Đã cập nhật tùy chọn thông báo cục bộ.', 'Updated local notification preferences.')
    );
  };

  const handleToggleArchive = (notificationId: string, currentlyArchived: boolean) => {
    commitDbState(toggleArchiveNotification(db, notificationId));
    showToast(
      currentlyArchived
        ? tr('Đã khôi phục thông báo vào hộp thư.', 'Restored notification to inbox.')
        : tr('Đã lưu trữ thông báo.', 'Archived notification.'),
      'info'
    );
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
            NESTRA Notifications • V1.6
          </span>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-extrabold text-slate-900">
            <Bell className="h-6 w-6 text-brand-primary" />
            {tr('Trung tâm thông báo', 'Notifications Center')}
          </h1>
        </div>
        {tab === 'INBOX' && unread > 0 && (
          <button
            type="button"
            onClick={readAllNotifications}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <CheckCheck className="h-4 w-4" /> {tr('Đánh dấu đã đọc tất cả', 'Mark all read')} ({unread})
          </button>
        )}
      </div>

      {/* Honest DEMO channel disclaimer */}
      <div className="mb-5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          {tr(
            'Chế độ Functional Demo: Chỉ hỗ trợ thông báo trong ứng dụng (in-app) lưu cục bộ. Hệ thống chưa gửi Email, SMS hoặc Zalo thật.',
            'Functional Demo mode: In-app local notifications only. Real Email, SMS, and Zalo delivery are disabled until connected.'
          )}
        </p>
      </div>

      {/* Tabs */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('INBOX')}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
              tab === 'INBOX' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            {tr('Hộp thư đến', 'Inbox')} ({inboxItems.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('ARCHIVED')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
              tab === 'ARCHIVED' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            <Archive className="h-3.5 w-3.5" /> {tr('Đã lưu trữ', 'Archived')} ({archivedItems.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('PREFERENCES')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
              tab === 'PREFERENCES' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            <Settings2 className="h-3.5 w-3.5" /> {tr('Tùy chọn kênh & nhóm', 'Preferences')}
          </button>
        </div>

        {tab !== 'PREFERENCES' && (
          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value as NotificationGroupKey | 'ALL')}
            aria-label={tr('Lọc nhóm thông báo', 'Filter notification group')}
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <option value="ALL">{tr('Tất cả 14 nhóm', 'All 14 groups')}</option>
            {NOTIFICATION_GROUP_META.map((g) => (
              <option key={g.key} value={g.key}>
                {lang === 'en' ? g.en : g.vi}
              </option>
            ))}
          </select>
        )}
      </div>

      {tab === 'PREFERENCES' ? (
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              {tr('Trạng thái kênh gửi thông báo', 'Delivery Channel Capabilities')}
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs">
                <div>
                  <div className="font-bold text-emerald-900">{tr('Trong ứng dụng', 'In-app')}</div>
                  <div className="text-[11px] text-emerald-700">{tr('Đang hoạt động (DEMO)', 'Active (DEMO)')}</div>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.inAppEnabled}
                  onChange={(e) =>
                    commitDbState(
                      saveUserNotificationPreference(db, currentUser.id, { inAppEnabled: e.target.checked })
                    )
                  }
                  className="accent-emerald-600"
                />
              </label>
              {[
                { label: 'Email', desc: tr('Chưa cấu hình', 'Not configured') },
                { label: 'SMS', desc: tr('Chưa cấu hình', 'Not configured') },
                { label: 'Zalo OA', desc: tr('Chưa cấu hình', 'Not configured') },
              ].map((ch) => (
                <div key={ch.label} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs opacity-75">
                  <div>
                    <div className="font-bold text-slate-700">{ch.label}</div>
                    <div className="text-[11px] text-slate-500">{ch.desc}</div>
                  </div>
                  <input type="checkbox" checked={false} disabled className="cursor-not-allowed" />
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h2 className="text-sm font-extrabold text-slate-900">
              {tr('Bật / tắt theo từng nhóm thông báo (14 nhóm)', 'Toggle notification groups (14 groups)')}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {tr(
                'Bỏ chọn để ẩn nhóm thông báo đó khỏi hộp thư của tài khoản hiện tại.',
                'Uncheck to mute that group from this account inbox.'
              )}
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {NOTIFICATION_GROUP_META.map((g) => {
                const muted = prefs.mutedGroups.includes(g.key);
                return (
                  <label
                    key={g.key}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs cursor-pointer ${
                      muted ? 'border-slate-200 bg-slate-50 text-slate-500' : 'border-slate-200 bg-white text-slate-800'
                    }`}
                  >
                    <span className="font-semibold">{lang === 'en' ? g.en : g.vi}</span>
                    <input
                      type="checkbox"
                      checked={!muted}
                      onChange={() => handleToggleMuteGroup(g.key)}
                      className="accent-[#00A982]"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {activeItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              {tab === 'ARCHIVED'
                ? tr('Chưa có thông báo nào được lưu trữ.', 'No archived notifications.')
                : tr('Không có thông báo nào khớp bộ lọc hiện tại.', 'No notifications match the current filter.')}
            </div>
          ) : (
            activeItems.map((n) => {
              const gKey = inferNotificationGroup(n);
              const gLabel = groupMetaMap.get(gKey);
              return (
                <div
                  key={n.id}
                  className={`rounded-2xl border p-4 transition ${
                    n.read ? 'border-slate-200 bg-white' : 'border-brand-primary/30 bg-brand-primary-light'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!n.read) readNotification(n.id);
                        if (n.linkPath && onNavigate) onNavigate(n.linkPath);
                      }}
                      className="flex-1 text-left cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          {gLabel ? (lang === 'en' ? gLabel.en : gLabel.vi) : gKey}
                        </span>
                        {!n.read && (
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                            {tr('Mới', 'Unread')}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-sm font-extrabold text-slate-900">{n.title}</p>
                      <p className="mt-1 text-xs text-slate-700">{n.message}</p>
                    </button>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-[11px] text-slate-500">
                        {new Date(n.createdAt).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US')}
                      </span>
                      {n.linkPath && onNavigate && (
                        <button
                          type="button"
                          onClick={() => {
                            if (!n.read) readNotification(n.id);
                            onNavigate(n.linkPath!);
                          }}
                          title={tr('Mở liên kết', 'Open link')}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:text-brand-primary cursor-pointer"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleToggleArchive(n.id, Boolean(n.archived))}
                        title={n.archived ? tr('Khôi phục', 'Restore') : tr('Lưu trữ', 'Archive')}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        {n.archived ? (
                          <ArchiveRestore className="h-3.5 w-3.5" />
                        ) : (
                          <Archive className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
