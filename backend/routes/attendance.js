const router = require("express").Router();
const ExcelJS = require("exceljs");
const supabase = require("../config/supabase");
const { requireAuth, requirePermission } = require("../middleware/auth");
const { notifyUser } = require("../utils/notify");
const { applyBranch, branchPayload } = require("../utils/branchContext");

router.use(requireAuth, requirePermission("attendance"));

function isPrivileged(user) {
  return (
    ["admin", "manager"].includes(user.role) || user.department === "Management"
  );
}

const OFFICE_HOUR = 11;
const GRACE_END_MINUTE = 10;
const GRACE_LIMIT = 3;

function parseAttendanceTime(value) {
  if (!value) return null;
  const match = String(value)
    .trim()
    .match(/^(\d{1,2}):([0-5]\d)\s*(am|pm)?$/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const period = match[3]?.toLowerCase();
  if (period) {
    if (hour < 1 || hour > 12) return null;
    if (period === "pm" && hour !== 12) hour += 12;
    if (period === "am" && hour === 12) hour = 0;
  } else if (hour > 23) return null;
  return {
    hour,
    minute,
    time: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`,
  };
}

async function calculateAttendance(date, time, employeeId) {
  const parsed = parseAttendanceTime(time);
  if (!parsed)
    return { error: "Time must be in 12-hour format, for example 11:30 AM." };
  const minutes = parsed.hour * 60 + parsed.minute;
  const officeMinutes = OFFICE_HOUR * 60;
  let status = "present";
  let deductionPercent = 0;

  if (minutes < officeMinutes) {
    status = "present";
    deductionPercent = 0;
  } else if (
    minutes >= officeMinutes &&
    minutes <= officeMinutes + GRACE_END_MINUTE
  ) {
    const monthStart = `${date.slice(0, 7)}-01`;
    const { data: graceDays, error } = await supabase
      .from("attendance")
      .select("date")
      .eq("employee_id", employeeId)
      .gte("date", monthStart)
      .lt("date", date)
      .gte("time", "11:00:00")
      .lte("time", "11:10:59");
    if (error) return { error: error.message, statusCode: 500 };
    const usedGrace = new Set((graceDays || []).map((row) => row.date)).size;
    if (usedGrace < GRACE_LIMIT) {
      status = "present";
      deductionPercent = 0;
    } else {
      status = "late";
      deductionPercent = 25;
    }
  } else if (
    minutes > officeMinutes + GRACE_END_MINUTE &&
    minutes <= 11 * 60 + 30
  ) {
    status = "late";
    deductionPercent = 25;
  } else if (minutes > 11 * 60 + 30 && minutes <= 12 * 60) {
    status = "late";
    deductionPercent = 50;
  } else if (minutes > 12 * 60 && minutes <= 13 * 60) {
    status = "late";
    deductionPercent = 75;
  } else {
    status = "absent";
    deductionPercent = 100;
  }
  return { status, deductionPercent, time: parsed.time };
}

function normalizeAttendanceAction(value) {
  const action = String(value || "check_in").toLowerCase();
  if (action === "checkout" || action === "check_out") return "check_out";
  return "check_in";
}

async function myEmployeeId(user, req) {
  if (!user) return null;

  const { data, error } = await supabase
    .from("employees")
    .select("id")
    .eq("branch_id", req.branchId)
    .or(`user_id.eq.${user.id},email.eq.${user.email}`)
    .limit(1)
    .maybeSingle();

  if (error && error.code !== "PGRST116") {
    console.error("myEmployeeId lookup failed:", error.message);
  }

  return data?.id || null;
}

async function buildAttendanceQuery(req) {
  const { start_date, end_date } = req.query;
  let query = supabase
    .from("attendance")
    .select("*, employees(id, name, department)")
    .order("date", { ascending: false });

  if (start_date) query = query.gte("date", start_date);
  if (end_date) query = query.lte("date", end_date);
  query = applyBranch(query, req);

  if (!isPrivileged(req.user)) {
    const empId = await myEmployeeId(req.user, req);
    query = query.eq(
      "employee_id",
      empId || "00000000-0000-0000-0000-000000000000",
    );
  }

  return query;
}

router.get("/", async (req, res) => {
  const { search } = req.query;
  const query = await buildAttendanceQuery(req);
  const { data, error } = await query;
  if (error) return res.status(500).json({ message: error.message });
  const filtered = search
    ? data.filter((r) =>
        r.employees?.name?.toLowerCase().includes(search.toLowerCase()),
      )
    : data;
  res.json(filtered);
});

router.get("/export/csv", async (req, res) => {
  const { search } = req.query;
  const query = await buildAttendanceQuery(req);
  const { data, error } = await query;
  if (error) return res.status(500).json({ message: error.message });

  const filtered = search
    ? data.filter((r) =>
        r.employees?.name?.toLowerCase().includes(search.toLowerCase()),
      )
    : data;
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("Attendance");
  worksheet.columns = [
    { header: "Employee", key: "employee", width: 24 },
    { header: "Department", key: "department", width: 20 },
    { header: "Date", key: "date", width: 14 },
    { header: "Time", key: "time", width: 12 },
    { header: "Status", key: "status", width: 14 },
    { header: "Notes", key: "notes", width: 30 },
  ];
  worksheet.getRow(1).font = { bold: true };
  filtered.forEach((row) => {
    worksheet.addRow({
      employee: row.employees?.name || "",
      department: row.employees?.department || "",
      date: row.date ? new Date(`${row.date}T00:00:00`) : "",
      time: row.time || "",
      status: row.status || "",
      notes: row.notes || "",
    });
  });
  worksheet.getColumn("date").numFmt = "yyyy-mm-dd";
  worksheet.autoFilter = "A1:F1";
  const buffer = await workbook.xlsx.writeBuffer();
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
  res.setHeader(
    "Content-Disposition",
    "attachment; filename=attendance-report.xlsx",
  );
  res.send(Buffer.from(buffer));
});

router.get("/grid", async (req, res) => {
  const days = parseInt(req.query.days || "14", 10);
  const since = new Date();
  since.setDate(since.getDate() - days);

  let employeesQuery = supabase
    .from("employees")
    .select("id, name, department")
    .eq("status", "active");
  employeesQuery = applyBranch(employeesQuery, req);
  if (!isPrivileged(req.user)) {
    const empId = await myEmployeeId(req.user, req);
    employeesQuery = employeesQuery.eq(
      "id",
      empId || "00000000-0000-0000-0000-000000000000",
    );
  }
  const { data: employees, error: empErr } = await employeesQuery;
  if (empErr) return res.status(500).json({ message: empErr.message });

  let recordsQuery = supabase
    .from("attendance")
    .select("employee_id, date, status, time")
    .gte("date", since.toISOString().slice(0, 10));
  recordsQuery = applyBranch(recordsQuery, req);
  if (!isPrivileged(req.user)) {
    const empId = await myEmployeeId(req.user, req);
    recordsQuery = recordsQuery.eq(
      "employee_id",
      empId || "00000000-0000-0000-0000-000000000000",
    );
  }
  const { data: records, error } = await recordsQuery;
  if (error) return res.status(500).json({ message: error.message });

  const grid = employees.map((emp) => ({
    employee: emp,
    days: records.filter((r) => r.employee_id === emp.id),
  }));
  res.json({ days, grid });
});

router.post("/", async (req, res) => {
  let {
    employee_id,
    date,
    time,
    notes,
    action,
    check_in_time,
    check_out_time,
  } = req.body;

  if (!["admin", "manager"].includes(req.user.role)) {
    employee_id = await myEmployeeId(req.user, req);
    if (!employee_id)
      return res.status(400).json({
        message:
          "No employee profile is linked to your account yet. Please ask the admin to create or link your employee profile.",
      });
  }
  if (!employee_id)
    return res.status(400).json({ message: "employee_id is required" });

  const { data: employee } = await supabase
    .from("employees")
    .select("id")
    .eq("id", employee_id)
    .eq("branch_id", req.branchId)
    .maybeSingle();
  if (!employee)
    return res
      .status(403)
      .json({ message: "Employee is outside the active office." });

  const attendanceAction = normalizeAttendanceAction(action);
  date = date || new Date().toISOString().slice(0, 10);

  const { data: existingAttendance, error: checkError } = await supabase
    .from("attendance")
    .select("*")
    .eq("employee_id", employee_id)
    .eq("date", date)
    .eq("branch_id", req.branchId)
    .maybeSingle();

  if (checkError && checkError.code !== "PGRST116") {
    return res.status(500).json({ message: checkError.message });
  }

  if (attendanceAction === "check_in") {
    if (existingAttendance) {
      return res.status(400).json({
        message:
          "Attendance already marked for this date. You can only check in once per day.",
      });
    }

    const checkInValue =
      check_in_time || time || new Date().toTimeString().slice(0, 5);
    const rule = await calculateAttendance(date, checkInValue, employee_id);
    if (rule.error)
      return res.status(rule.statusCode || 400).json({ message: rule.error });

    const attendanceRecord = branchPayload(req, {
      employee_id,
      date,
      time: rule.time,
      check_in_time: rule.time,
      check_out_time: null,
      status: rule.status,
      deduction_percent: rule.deductionPercent,
      notes,
      marked_by: req.user.id,
    });

    let { data, error } = await supabase
      .from("attendance")
      .insert([attendanceRecord])
      .select("*, employees(name, department, user_id)")
      .single();

    if (error?.message?.includes("deduction_percent")) {
      const { deduction_percent, ...legacyRecord } = attendanceRecord;
      ({ data, error } = await supabase
        .from("attendance")
        .insert([legacyRecord])
        .select("*, employees(name, department, user_id)")
        .single());
    }

    if (error) return res.status(500).json({ message: error.message });

    if (data.employees?.user_id && data.employees.user_id !== req.user.id) {
      const io = req.app.get("io");
      await notifyUser(io, data.employees.user_id, {
        type: "attendance",
        title: "Attendance marked",
        message: `Your attendance for ${data.date} was marked as "${data.status}".`,
        related_id: data.id,
        branch_id: req.branchId,
      });
    }

    return res.status(201).json(data);
  }

  if (!existingAttendance) {
    return res.status(400).json({
      message: "Please check in first before checking out.",
    });
  }

  if (existingAttendance.check_out_time) {
    return res.status(400).json({
      message: "Checkout already recorded for this date.",
    });
  }

  const checkoutValue =
    check_out_time || time || new Date().toTimeString().slice(0, 5);
  const parsedCheckout = parseAttendanceTime(checkoutValue);
  if (!parsedCheckout) {
    return res.status(400).json({
      message: "Checkout time must be in 12-hour format, for example 1:30 PM.",
    });
  }

  const updatePayload = {
    check_out_time: parsedCheckout.time,
    notes: notes ?? existingAttendance.notes,
    marked_by: req.user.id,
  };

  const { data, error } = await supabase
    .from("attendance")
    .update(updatePayload)
    .eq("id", existingAttendance.id)
    .eq("branch_id", req.branchId)
    .select("*, employees(name, department, user_id)")
    .single();

  if (error) return res.status(500).json({ message: error.message });

  res.status(200).json(data);
});

router.put("/:id", async (req, res) => {
  const { data, error } = await supabase
    .from("attendance")
    .update(branchPayload(req, req.body))
    .eq("id", req.params.id)
    .eq("branch_id", req.branchId)
    .select("*, employees(name, department)")
    .single();
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

module.exports = router;
