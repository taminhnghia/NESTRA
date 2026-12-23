import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useLanguage } from '../contexts/LanguageContext';

export function PWAInstallButton({ className = '' }: { className?: string }) {
  const { canInstall, promptInstall } = usePWAInstall();
  const { lang } = useLanguage();
  if (!canInstall) return null;

  return (
    <button
      type="button"
      onClick={() => {
        void promptInstall();
      }}
      className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-white/25 hover:bg-white/10 text-white text-xs font-medium transition-colors cursor-pointer ${className}`}
    >
      <Download className="w-3.5 h-3.5 text-[#00A982]" />
      {lang === 'en' ? 'Install NESTRA App' : 'Cài ứng dụng NESTRA'}
    </button>
  );
}
