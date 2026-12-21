import {
  Compass,
  Heart,
  GitCompare,
  Calendar,
  Handshake,
  CheckSquare,
  MessageSquare,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';

export function RentalJourneyPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { db, currentUser } = useAppStore();
  const { tr } = useLanguage();

  const savedCount = db.savedListingIds.length;
  const compareCount = db.compareListingIds.length;
  const requestCount = (db.rentalRequests || []).filter((r) => r.authorUserId === currentUser.id).length;
  const tourCount = (db.tourItineraries || []).filter((t) => t.userId === currentUser.id).length;
  const offerCount = (db.rentalOffers || []).filter(
    (o) => o.renterUserId === currentUser.id || o.hostUserId === currentUser.id
  ).length;
  const convCount = (db.conversations || []).filter((c) => c.participantUserIds.includes(currentUser.id)).length;
  const checklist = (db.moveInChecklists || []).find((c) => c.userId === currentUser.id);
  const moveInPct =
    checklist && checklist.tasks.length > 0
      ? Math.round((checklist.tasks.filter((t) => t.done).length / checklist.tasks.length) * 100)
      : 0;

  const steps = [
    {
      step: 1,
      title: tr('Tìm kiếm & Nhu cầu thuê', 'Search & Rental Requests'),
      desc: tr('Lưu tiêu chí tìm kiếm hoặc đăng nhu cầu để chủ nhà đề xuất phòng trống.', 'Save searches or post a request so hosts propose matching rooms.'),
      stat: `${requestCount} ${tr('nhu cầu đang quản lý', 'requests')}`,
      cta: tr('Đăng / xem nhu cầu', 'Open requests'),
      path: '/yeu-cau-thue',
      icon: Compass,
    },
    {
      step: 2,
      title: tr('Phòng đã lưu', 'Saved Listings'),
      desc: tr('Quản lý bộ sưu tập phòng ưng ý để theo dõi giá và tình trạng còn trống.', 'Track shortlisted rooms, prices, and availability.'),
      stat: `${savedCount} ${tr('phòng đã lưu', 'saved')}`,
      cta: tr('Mở danh sách lưu', 'View saved'),
      path: '/da-luu',
      icon: Heart,
    },
    {
      step: 3,
      title: tr('So sánh chi phí thực tế', 'True Cost Comparison'),
      desc: tr('Đối chiếu tiền thuê + điện nước + gửi xe + chi phí dọn vào.', 'Compare rent + utilities + parking + move-in costs side by side.'),
      stat: `${compareCount} ${tr('phòng đang so sánh', 'comparing')}`,
      cta: tr('So sánh ngay', 'Open compare'),
      path: '/so-sanh',
      icon: GitCompare,
    },
    {
      step: 4,
      title: tr('Hành trình xem phòng & Chat', 'Viewing Tour & Messages'),
      desc: tr('Lên lịch xem nhiều phòng trong ngày và trao đổi trực tiếp qua NESTRA Chat.', 'Plan multi-stop tours and message hosts directly.'),
      stat: `${tourCount} ${tr('hành trình', 'tours')} • ${convCount} ${tr('hội thoại', 'chats')}`,
      cta: tr('Lập hành trình xem', 'Plan tour'),
      path: '/hanh-trinh-xem-phong',
      icon: Calendar,
    },
    {
      step: 5,
      title: tr('Thương lượng giá thuê (Offer)', 'Rental Offers & Negotiation'),
      desc: tr('Gửi mức giá đề nghị, phản đề xuất rõ ràng và khóa lịch sử khi đồng thuận.', 'Negotiate rent, deposit & term with full version history.'),
      stat: `${offerCount} ${tr('đề nghị giá', 'offers')}`,
      cta: tr('Mở đề nghị giá', 'Open offers'),
      path: '/de-nghi-gia',
      icon: Handshake,
    },
    {
      step: 6,
      title: tr('Chuẩn bị chuyển nhà', 'Move-In Preparation'),
      desc: tr('Hoàn tất 12 nhóm việc từ chốt chỉ số điện nước đến đặt dịch vụ chuyển đồ.', 'Complete 12 move-in task groups linked to Living Services.'),
      stat: `${moveInPct}% ${tr('hoàn thành', 'complete')}`,
      cta: tr('Mở checklist chuyển nhà', 'Open checklist'),
      path: '/chuyen-nha',
      icon: CheckSquare,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
            NESTRA Journey • V1.5
          </span>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {tr('Hành trình thuê nhà của tôi', 'My Rental Journey')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {tr(
              'Theo dõi trọn vẹn 6 bước từ tìm phòng đến ngày dọn vào ở. Số liệu tính trực tiếp từ dữ liệu tài khoản hiện tại.',
              'Track all 6 steps from search to move-in. Metrics are calculated live from your current account state.'
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onNavigate('/tin-nhan')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700"
          >
            <MessageSquare className="h-4 w-4 text-brand-primary" /> {tr('Tin nhắn', 'Messages')} ({convCount})
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/ho-so-thue')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white"
          >
            <ShieldCheck className="h-4 w-4" /> Rental Passport
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {steps.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.step} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand-primary-light text-brand-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                  {tr('Bước', 'Step')} {s.step}/6
                </span>
              </div>
              <h2 className="mt-3 text-base font-extrabold text-slate-900">{s.title}</h2>
              <p className="mt-1 text-xs text-slate-600">{s.desc}</p>
              <p className="mt-3 text-sm font-extrabold text-brand-primary">{s.stat}</p>
              <button
                type="button"
                onClick={() => onNavigate(s.path)}
                className="mt-auto pt-4 inline-flex items-center gap-1 text-xs font-bold text-slate-900 hover:text-brand-primary"
              >
                {s.cta} <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
