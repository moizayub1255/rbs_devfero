import { AlertTriangle, BellRing, CheckCircle2, Info } from "lucide-react";
import { useNotifications } from "../../context/NotificationContext";

const toneConfig = {
  success: {
    icon: CheckCircle2,
    ring: "bg-emerald-600/10 text-emerald-600 dark:text-emerald-200",
    card: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-700/40 dark:bg-emerald-500/10",
  },
  danger: {
    icon: AlertTriangle,
    ring: "bg-red-600/10 text-red-600 dark:text-red-200",
    card: "border-red-200 bg-red-50 text-red-700 dark:border-red-700/40 dark:bg-red-500/10",
  },
  info: {
    icon: BellRing,
    ring: "bg-royal-600/10 text-royal-600 dark:text-royal-200",
    card: "border-royal-200 bg-royal-50 text-royal-700 dark:border-royal-700/40 dark:bg-royal-500/10",
  },
  warning: {
    icon: Info,
    ring: "bg-amber-600/10 text-amber-600 dark:text-amber-200",
    card: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-700/40 dark:bg-amber-500/10",
  },
};

export default function ToastContainer() {
  const { toasts } = useNotifications() || { toasts: [] };
  if (!toasts.length) return null;

  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 w-[320px]">
      {toasts.map((t) => {
        const tone = t.tone || "info";
        const config = toneConfig[tone] || toneConfig.info;
        const Icon = config.icon;
        return (
          <div
            key={t.id}
            className={`card px-4 py-3 flex gap-3 items-start animate-popIn border ${config.card}`}
          >
            <div
              className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${config.ring}`}
            >
              <Icon size={16} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">
                {t.title || "Notification"}
              </p>
              {t.message && (
                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                  {t.message}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
