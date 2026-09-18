const supabase = require("../config/supabase");
const { notifyUser } = require("./notify");

const MINUTE = 60 * 1000;
const ABSENCE_CUTOFF_HOUR = 13;
const ABSENCE_NOTE = "Attendance not marked by employee";
const AUTO_CHECKOUT_EMAILS = process.env.AUTO_CHECKOUT_EMAILS || "";
const AUTO_CHECKOUT_TIME = process.env.AUTO_CHECKOUT_TIME || "06:00 PM";

function normalizeAutoCheckoutEmails(value) {
  return String(value || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

function normalizeAutoCheckoutTime(value) {
  const source = String(value || "").trim();
  const match = source.match(/^(\d{1,2}):(\d{2})\s*(am|pm)?$/i);
  if (!match) return null;

  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const period = (match[3] || "").toLowerCase();

  if (hour < 0 || hour > 12 || minute < 0 || minute > 59) return null;

  if (period === "pm" && hour !== 12) hour += 12;
  if (period === "am" && hour === 12) hour = 0;

  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`;
}

function resolveAutoCheckoutTime({
  currentTime,
  scheduledTime,
  existingCheckoutTime,
}) {
  const normalizedExisting = existingCheckoutTime
    ? String(existingCheckoutTime).slice(0, 8)
    : null;

  if (normalizedExisting) {
    return { shouldApply: false, value: normalizedExisting };
  }

  if (currentTime < scheduledTime) {
    return { shouldApply: false, value: null };
  }

  return { shouldApply: true, value: scheduledTime };
}

function localDate(now) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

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

async function markUnmarkedEmployeesAbsent(now = new Date()) {
  if (now.getHours() < ABSENCE_CUTOFF_HOUR) return;

  const date = localDate(now);
  const { data: employees, error: employeeError } = await supabase
    .from("employees")
    .select("id, branch_id")
    .eq("status", "active")
    .not("branch_id", "is", null);
  if (employeeError) throw employeeError;

  const { data: existing, error: attendanceError } = await supabase
    .from("attendance")
    .select("employee_id")
    .eq("date", date);
  if (attendanceError) throw attendanceError;

  const markedEmployeeIds = new Set(
    (existing || []).map((record) => record.employee_id),
  );
  const missingRecords = (employees || [])
    .filter((employee) => !markedEmployeeIds.has(employee.id))
    .map((employee) => ({
      employee_id: employee.id,
      branch_id: employee.branch_id,
      date,
      time: null,
      check_in_time: null,
      check_out_time: null,
      status: "absent",
      deduction_percent: 100,
      notes: ABSENCE_NOTE,
      marked_by: null,
    }));

  for (const record of missingRecords) {
    const { error } = await supabase.from("attendance").insert(record);
    if (error && error.code !== "23505") throw error;
  }
}

async function markConfiguredAutoCheckout(now = new Date()) {
  const configuredEmails = normalizeAutoCheckoutEmails(AUTO_CHECKOUT_EMAILS);
  if (!configuredEmails.length) return;

  const autoCheckoutTime = normalizeAutoCheckoutTime(AUTO_CHECKOUT_TIME);
  if (!autoCheckoutTime) return;

  const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes(),
  ).padStart(2, "0")}:00`;

  const { data: employees, error: employeeError } = await supabase
    .from("employees")
    .select("id, email, branch_id")
    .in("email", configuredEmails)
    .eq("status", "active")
    .not("branch_id", "is", null);
  if (employeeError) throw employeeError;

  const date = localDate(now);
  const employeeIds = (employees || []).map((employee) => employee.id);
  if (!employeeIds.length) return;

  const { data: existing, error: attendanceError } = await supabase
    .from("attendance")
    .select("id, employee_id, check_out_time")
    .in("employee_id", employeeIds)
    .eq("date", date);
  if (attendanceError) throw attendanceError;

  const completed = new Set(
    (existing || [])
      .filter((row) => row.check_out_time)
      .map((row) => row.employee_id),
  );

  for (const employee of employees || []) {
    const record = existing?.find((row) => row.employee_id === employee.id);
    const checkoutDecision = resolveAutoCheckoutTime({
      currentTime,
      scheduledTime: autoCheckoutTime,
      existingCheckoutTime: record?.check_out_time,
    });

    if (!checkoutDecision.shouldApply) continue;

    if (!record) {
      const { error } = await supabase.from("attendance").insert({
        employee_id: employee.id,
        branch_id: employee.branch_id,
        date,
        time: checkoutDecision.value,
        check_in_time: checkoutDecision.value,
        check_out_time: checkoutDecision.value,
        status: "present",
        deduction_percent: 0,
        notes: "Auto checkout via scheduler",
        marked_by: null,
      });
      if (error && error.code !== "23505") throw error;
      continue;
    }

    const { error } = await supabase
      .from("attendance")
      .update({
        check_out_time: checkoutDecision.value,
        notes: record.notes || "Auto checkout via scheduler",
        marked_by: null,
      })
      .eq("id", record.id);
    if (error) throw error;
  }
}

function startTaskScheduler(io) {
  Promise.all([
    processTasks(io),
    markUnmarkedEmployeesAbsent(),
    markConfiguredAutoCheckout(),
  ]).catch((err) => console.error("[taskScheduler]", err.message));
  setInterval(() => {
    Promise.all([
      processTasks(io),
      markUnmarkedEmployeesAbsent(),
      markConfiguredAutoCheckout(),
    ]).catch((err) => console.error("[taskScheduler]", err.message));
  }, MINUTE);
}

module.exports = startTaskScheduler;
module.exports.processTasks = processTasks;
module.exports.taskDueAt = taskDueAt;
module.exports.markUnmarkedEmployeesAbsent = markUnmarkedEmployeesAbsent;
module.exports.markConfiguredAutoCheckout = markConfiguredAutoCheckout;
module.exports.normalizeAutoCheckoutEmails = normalizeAutoCheckoutEmails;
module.exports.normalizeAutoCheckoutTime = normalizeAutoCheckoutTime;
module.exports.resolveAutoCheckoutTime = resolveAutoCheckoutTime;
