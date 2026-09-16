const supabase = require("../config/supabase");
const { notifyUser } = require("./notify");

const MINUTE = 60 * 1000;

function taskDueAt(task) {
  if (!task.due_date || !task.due_time) return null;
  const dueAt = new Date(
    `${task.due_date}T${String(task.due_time).slice(0, 8)}`,
  );
  return Number.isNaN(dueAt.getTime()) ? null : dueAt;
}

async function branchRecipients(branchId) {
  const { data, error } = await supabase
    .from("users")
    .select("id")
    .eq("status", "active")
    .or("role.eq.admin,role.eq.manager,department.eq.Management");
  if (error) throw error;

  const { data: access } = await supabase
    .from("user_branch_access")
    .select("user_id")
    .eq("branch_id", branchId);
  const allowed = new Set((access || []).map((row) => row.user_id));
  return (data || []).map((user) => user.id).filter((id) => allowed.has(id));
}

async function notifyTask(io, task, kind) {
  const dueText = `${task.due_date} at ${String(task.due_time).slice(0, 5)}`;
  if (kind === "reminder" && task.assigned_to) {
    await notifyUser(io, task.assigned_to, {
      type: "task_reminder",
      title: "Task due in 5 minutes",
      message: `Your task is due at ${dueText}: ${task.description}`,
      related_id: task.id,
      branch_id: task.branch_id,
    });
  }

  if (kind === "overdue") {
    const recipients = new Set(await branchRecipients(task.branch_id));
    if (task.assigned_to) recipients.add(task.assigned_to);
    await Promise.all(
      [...recipients].map((userId) =>
        notifyUser(io, userId, {
          type: "task_overdue",
          title: "Task overdue by 10 minutes",
          message: `${task.assignee?.full_name || "Assigned employee"}: ${task.description}`,
          related_id: task.id,
          branch_id: task.branch_id,
        }),
      ),
    );
  }
}

async function processTasks(io, now = new Date()) {
  const { data: tasks, error } = await supabase
    .from("tasks")
    .select(
      "id, description, assigned_to, assignee:assigned_to(full_name), due_date, due_time, status, branch_id, reminder_sent, overdue_notified",
    )
    .neq("status", "completed")
    .not("due_date", "is", null)
    .not("due_time", "is", null);
  if (error) throw error;

  for (const task of tasks || []) {
    const dueAt = taskDueAt(task);
    if (!dueAt) continue;
    const minutesUntilDue = (dueAt.getTime() - now.getTime()) / MINUTE;

    if (!task.reminder_sent && minutesUntilDue <= 5 && minutesUntilDue > 0) {
      await notifyTask(io, task, "reminder");
      await supabase
        .from("tasks")
        .update({ reminder_sent: true })
        .eq("id", task.id);
    }

    if (!task.overdue_notified && minutesUntilDue <= -10) {
      await notifyTask(io, task, "overdue");
      await supabase
        .from("tasks")
        .update({ overdue_notified: true })
        .eq("id", task.id);
    }
  }
}

function startTaskScheduler(io) {
  processTasks(io).catch((err) =>
    console.error("[taskScheduler]", err.message),
  );
  setInterval(() => {
    processTasks(io).catch((err) =>
      console.error("[taskScheduler]", err.message),
    );
  }, MINUTE);
}

module.exports = startTaskScheduler;
module.exports.processTasks = processTasks;
module.exports.taskDueAt = taskDueAt;
