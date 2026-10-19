const STYLES = {
  // attendance
  present: 'bg-royal-500/10 text-royal-600 dark:text-royal-300',
  late: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  absent: 'bg-red-500/10 text-red-600 dark:text-red-400',
  onleave: 'bg-royal-500/10 text-royal-600 dark:text-royal-300',
  not_marked: 'bg-slate-400/10 text-slate-500 dark:text-slate-400',
  // generic active/status
  active: 'bg-royal-500/10 text-royal-600 dark:text-royal-300',
  inactive: 'bg-slate-400/10 text-slate-500 dark:text-slate-400',
  resigned: 'bg-red-500/10 text-red-600 dark:text-red-400',
  terminated: 'bg-red-500/10 text-red-600 dark:text-red-400',
  // leave / requests
  pending: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  accepted: 'bg-royal-500/10 text-royal-600 dark:text-royal-300',
  rejected: 'bg-red-500/10 text-red-600 dark:text-red-400',
  paid: 'bg-royal-500/10 text-royal-600 dark:text-royal-300',
  // leads stages
  new: 'bg-royal-500/10 text-royal-600 dark:text-royal-300',
  contacted: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
  quoted: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
  negotiating: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  lost: 'bg-red-500/10 text-red-600 dark:text-red-400',
  no_stage: 'bg-slate-400/10 text-slate-500 dark:text-slate-400',
  sale_done: 'bg-royal-500/10 text-royal-600 dark:text-royal-300',
  // tasks
  not_started: 'bg-slate-400/10 text-slate-500 dark:text-slate-400',
  in_progress: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  completed: 'bg-royal-500/10 text-royal-600 dark:text-royal-300',
  // priority
  low: 'bg-royal-500/10 text-royal-600 dark:text-royal-300',
  medium: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  high: 'bg-red-500/10 text-red-600 dark:text-red-400',
  // objections
  open: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  resolved: 'bg-royal-500/10 text-royal-600 dark:text-royal-300',
};

const LABELS = {
  onleave: 'On Leave', not_marked: 'Not Marked', no_stage: 'No Stage',
  not_started: 'Not Started', in_progress: 'In Progress',
};

export default function Badge({ status }) {
  if (!status) return <span className="text-slate-400 text-xs">—</span>;
  const style = STYLES[status] || 'bg-slate-400/10 text-slate-500';
  const label = LABELS[status] || status.replace(/_/g, ' ');
  return <span className={`badge capitalize ${style}`}>{label}</span>;
}
