import { CheckCircle2, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  message: string;
  tone?: 'success' | 'info';
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#0F172A] text-white px-4 py-3 rounded-xl shadow-xl flex items-center gap-3 text-sm"
    >
      {toast.tone === 'info' ? (
        <Info className="w-4 h-4 text-[#60A5FA] shrink-0" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0" aria-hidden="true" />
      )}
      <span className="leading-snug flex-1">{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Đóng thông báo"
        className="text-white/70 hover:text-white transition-colors p-0.5 cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
