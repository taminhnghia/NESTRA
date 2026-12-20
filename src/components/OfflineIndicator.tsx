import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useLanguage } from '../contexts/LanguageContext';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const { lang } = useLanguage();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="bg-[#102A43] text-white text-xs py-2 px-4 flex items-center justify-center gap-2"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#FF6846] shrink-0" />
      <span>
        {lang === 'en'
          ? 'You are offline. Local data remains available; live maps may be temporarily unavailable.'
          : 'Bạn đang ngoại tuyến. Dữ liệu cục bộ vẫn xem được; bản đồ trực tuyến có thể tạm gián đoạn.'}
      </span>
    </div>
  );
}
