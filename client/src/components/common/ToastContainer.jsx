import { Bell, X } from 'lucide-react';
import { useSocket } from '../../context/SocketContext';

export default function ToastContainer() {
  const { toasts, dismissToast } = useSocket();

  if (!toasts.length) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-4 right-3 left-3 sm:left-auto sm:right-4 z-[60] flex flex-col gap-2.5 sm:max-w-sm sm:w-[calc(100vw-2rem)]"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="bg-[#101719] text-[#EDEEEF] rounded-xl p-3.5 sm:p-4 border border-[#23B4AC]/50 shadow-lg flex items-start gap-3"
        >
          <div className="w-8 h-8 rounded-lg bg-[#193538] text-[#23B4AC] border border-[#23B4AC]/30 flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold truncate">{toast.title}</p>
            {toast.message && (
              <p className="text-xs text-[#A5A8A9] mt-0.5 line-clamp-2">{toast.message}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="text-[#A5A8A9] hover:text-[#EDEEEF] p-0.5 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
