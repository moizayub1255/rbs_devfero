export default function StatCard({ icon: Icon, label, value, tone = "royal" }) {
  const tones = {
    royal: "bg-royal-600/10 text-royal-600 dark:text-royal-300",
    green: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    red: "bg-red-500/10 text-red-600 dark:text-red-400",
    slate: "bg-slate-500/10 text-slate-600 dark:text-slate-300",
  };
  return (
    <div className="card p-5 flex items-center gap-4 min-w-0">
      <div
        className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${tones[tone]}`}
      >
        <Icon size={20} strokeWidth={2} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-2xl font-display font-bold text-slate-800 dark:text-slate-50 leading-tight">
          {value}
        </p>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 leading-tight whitespace-normal break-words">
          {label}
        </p>
      </div>
    </div>
  );
}
