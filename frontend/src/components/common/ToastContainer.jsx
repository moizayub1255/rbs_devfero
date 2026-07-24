import { BellRing } from 'lucide-react';
import { useNotifications } from '../../context/NotificationContext';

export default function ToastContainer() {
  const { toasts } = useNotifications() || { toasts: [] };
  if (!toasts.length) return null;

  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 w-[320px]">
      {toasts.map((t) => (
        <div key={t.id} className="card px-4 py-3 flex gap-3 items-start animate-popIn border-royal-200 dark:border-royal-800">
          <div className="h-8 w-8 rounded-full bg-royal-600/10 text-royal-600 dark:text-royal-300 flex items-center justify-center shrink-0">
            <BellRing size={16} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">{t.title}</p>
            {t.message && <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{t.message}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}
