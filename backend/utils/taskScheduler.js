const supabase = require('../config/supabase');
const { notifyUser } = require('./notify');

function startTaskScheduler(io) {
  setInterval(async () => {
    try {
      const now = new Date();
      const today = now.toISOString().slice(0, 10);
      const hhmm = now.toTimeString().slice(0, 5);

      const { data: dueTasks } = await supabase
        .from('tasks')
        .select('id, description, assigned_to, due_time')
        .eq('due_date', today)
        .eq('notified', false)
        .neq('status', 'completed')
        .lte('due_time', `${hhmm}:59`);

      for (const t of dueTasks || []) {
        if (t.assigned_to) {
          await notifyUser(io, t.assigned_to, { type: 'task_due', title: 'Task due now', message: t.description, related_id: t.id });
        }
        await supabase.from('tasks').update({ notified: true }).eq('id', t.id);
      }
    } catch (err) {
      console.error('[taskScheduler]', err.message);
    }
  }, 60 * 1000); // check every minute
}

module.exports = startTaskScheduler;