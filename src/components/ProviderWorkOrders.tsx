import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { requireSupabaseClient } from '../lib/supabase';

const copy = {
  vi: ['Việc được giao','Đăng nhập','Chưa kết nối dịch vụ','Đang tải…','Chưa có công việc','Thử lại','Chờ nhận','Đang làm','Đã hoàn thành','Nhận việc','Hoàn thành','Không thể đồng bộ. Vui lòng tải lại.','Tải lại','Trước','Sau'],
  en: ['My assignments','Sign in','Service not connected','Loading…','No assignments','Retry','Assigned','In progress','Completed','Accept','Complete','Sync failed. Please reload.','Reload','Previous','Next'],
  ko: ['배정된 작업','로그인','서비스 연결 안 됨','불러오는 중…','배정된 작업 없음','다시 시도','배정됨','진행 중','완료됨','수락','완료','동기화 실패. 새로고침하세요.','새로고침','이전','다음'],
  ru: ['Мои задания','Войти','Сервис не подключён','Загрузка…','Нет заданий','Повторить','Назначено','В работе','Завершено','Принять','Завершить','Ошибка синхронизации. Обновите страницу.','Обновить','Назад','Далее'],
  'zh-Hans': ['我的任务','登录','服务未连接','加载中…','暂无任务','重试','待接单','进行中','已完成','接单','完成','同步失败，请刷新。','刷新','上一页','下一页'],
  'zh-Hant': ['我的任務','登入','服務未連線','載入中…','暫無任務','重試','待接單','進行中','已完成','接單','完成','同步失敗，請重新整理。','重新整理','上一頁','下一頁'],
} as const;
type Order = { id: string; title: string; status: 'assigned' | 'accepted' | 'completed'; created_at: string };
const button = 'min-h-11 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';
const size = 20;

export default function ProviderWorkOrders({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { lang } = useLanguage();
  const { authMode, isLoading, isSupabaseReady, authUser } = useAuth();
  const t = copy[lang];
  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-6" aria-live="polite">
      <h1 className="mb-5 text-2xl font-bold">{t[0]}</h1>
      {isLoading ? t[3] : authMode !== 'SUPABASE' || !isSupabaseReady ? t[2] :
        !authUser ? <button className={button} onClick={() => onNavigate('/login')}>{t[1]}</button> :
          <Queue key={authUser.id} uid={authUser.id} />}
    </section>
  );
}

function Queue({ uid }: { uid: string }) {
  const { lang, localeMeta } = useLanguage();
  const t = copy[lang];
  const [orders, setOrders] = useState<Order[]>([]);
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const reload = () => setRevision(n => n + 1);

  useEffect(() => {
    let current = true;
    setBusy(true);
    setFailed(false);
    setOrders([]);
    async function load() {
      try {
        const { data, error } = await requireSupabaseClient().from('provider_work_orders')
          .select('id,title,status,created_at').eq('provider_user_id', uid).is('revoked_at', null)
          .order('created_at', { ascending: false }).order('id').range(page * size, page * size + size);
        if (error || !data) throw error;
        if (current) setOrders(data as Order[]);
      } catch {
        if (current) setFailed(true);
      } finally {
        if (current) setBusy(false);
      }
    }
    void load();
    return () => { current = false; };
  }, [uid, page, revision]);

  async function advance(order: Order) {
    if (busy || order.status === 'completed') return;
    setBusy(true);
    try {
      const next = order.status === 'assigned' ? 'accepted' : 'completed';
      const { data, error } = await requireSupabaseClient().from('provider_work_orders')
        .update({ status: next }).eq('id', order.id).eq('provider_user_id', uid)
        .eq('status', order.status).is('revoked_at', null).select('id').single();
      if (error || !data) throw error;
      reload();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  if (failed) return <div role="alert">{t[11]} <button className={button} onClick={reload}>{t[5]}</button></div>;
  return (
    <div className="space-y-3" aria-busy={busy}>
      {busy ? <p>{t[3]}</p> : !orders.length && <p>{t[4]}</p>}
      {orders.slice(0, size).map(order => (
        <article key={order.id} className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-600">{new Date(order.created_at).toLocaleDateString(localeMeta.bcp47)}</p>
          <h2 className="my-2 font-semibold [overflow-wrap:anywhere]">{order.title}</h2>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{t[{ assigned: 6, accepted: 7, completed: 8 }[order.status]]}</span>
            {order.status !== 'completed' && <button className={button} disabled={busy} onClick={() => void advance(order)}>
              {order.status === 'assigned' ? t[9] : t[10]}
            </button>}
          </div>
        </article>
      ))}
      <div className="flex flex-wrap gap-2">
        {page > 0 && <button className={button} disabled={busy} onClick={() => setPage(page - 1)}>{t[13]}</button>}
        <button className={button} disabled={busy} onClick={reload}>{t[12]}</button>
        {orders.length > size && <button className={button} disabled={busy} onClick={() => setPage(page + 1)}>{t[14]}</button>}
      </div>
    </div>
  );
}
