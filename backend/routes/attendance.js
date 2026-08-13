const router = require("express").Router();
const supabase = require("../config/supabase");
const { requireAuth, requirePermission } = require("../middleware/auth");
const { notifyUser } = require("../utils/notify");

router.use(requireAuth, requirePermission("attendance"));

function isPrivileged(user) {
  return (
    ["admin", "manager"].includes(user.role) || user.department === "Management"
  );
}

async function myEmployeeId(user) {
  if (!user) return null;

  const { data, error } = await supabase
    .from("employees")
    .select("id")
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

  if (!isPrivileged(req.user)) {
    const empId = await myEmployeeId(req.user);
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
  const headers = ["Employee", "Department", "Date", "Time", "Status", "Notes"];
  const rows = filtered.map((row) =>
    [
      row.employees?.name || "",
      row.employees?.department || "",
      row.date,
      row.time,
      row.status,
      row.notes,
    ]
      .map((value) => JSON.stringify(value ?? ""))
      .join(","),
  );
  const csv = [headers.join(","), ...rows].join("\n");
  res.setHeader("Content-Type", "text/csv");
  res.setHeader(
    "Content-Disposition",
    "attachment; filename=attendance-report.csv",
  );
  res.send(csv);
});

router.get("/grid", async (req, res) => {
  const days = parseInt(req.query.days || "14", 10);
  const since = new Date();
  since.setDate(since.getDate() - days);

  let employeesQuery = supabase
    .from("employees")
    .select("id, name, department")
    .eq("status", "active");
  if (!isPrivileged(req.user)) {
    const empId = await myEmployeeId(req.user);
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
  if (!isPrivileged(req.user)) {
    const empId = await myEmployeeId(req.user);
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
  let { employee_id, date, time, status, notes } = req.body;

  if (!["admin", "manager"].includes(req.user.role)) {
    employee_id = await myEmployeeId(req.user);
    if (!employee_id)
      return res.status(400).json({
        message:
          "No employee profile is linked to your account yet. Please ask the admin to create or link your employee profile.",
      });

    date = new Date().toISOString().slice(0, 10);
    time = new Date().toTimeString().slice(0, 8);
  }
  if (!employee_id || !status)
    return res
      .status(400)
      .json({ message: "employee_id and status are required" });

  const { data, error } = await supabase
    .from("attendance")
    .upsert(
      [
        {
          employee_id,
          date: date || new Date().toISOString().slice(0, 10),
          time: time || new Date().toTimeString().slice(0, 8),
          status,
          notes,
          marked_by: req.user.id,
        },
      ],
      { onConflict: "employee_id,date" },
    )
    .select("*, employees(name, department, user_id)")
    .single();

  if (error) return res.status(500).json({ message: error.message });

  // Notify the employee if someone else marked their attendance
  if (data.employees?.user_id && data.employees.user_id !== req.user.id) {
    const io = req.app.get("io");
    await notifyUser(io, data.employees.user_id, {
      type: "attendance",
      title: "Attendance marked",
      message: `Your attendance for ${data.date} was marked as "${data.status}".`,
      related_id: data.id,
    });
  }

  res.status(201).json(data);
});

router.put("/:id", async (req, res) => {
  const { data, error } = await supabase
    .from("attendance")
    .update(req.body)
    .eq("id", req.params.id)
    .select("*, employees(name, department)")
    .single();
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

module.exports = router;
