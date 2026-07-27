const router = require("express").Router();
const supabase = require("../config/supabase");
const { requireAuth, requirePermission } = require("../middleware/auth");

router.use(requireAuth, requirePermission("attendance"));

// Helper: find the employees.id linked to the logged-in user
async function myEmployeeId(userId) {
  const { data } = await supabase
    .from("employees")
    .select("id")
    .eq("user_id", userId)
    .single();
  return data?.id || null;
}

// GET /api/attendance?search=  (admin/manager — all employees; others — own only)
router.get("/", async (req, res) => {
  const { search } = req.query;
  let query = supabase
    .from("attendance")
    .select("*, employees(id, name, department)")
    .order("date", { ascending: false });

  if (!["admin", "manager"].includes(req.user.role)) {
    const empId = await myEmployeeId(req.user.id);
    query = query.eq(
      "employee_id",
      empId || "00000000-0000-0000-0000-000000000000",
    );
  }

  const { data, error } = await query;
  if (error) return res.status(500).json({ message: error.message });

  const filtered = search
    ? data.filter((r) =>
        r.employees?.name?.toLowerCase().includes(search.toLowerCase()),
      )
    : data;
  res.json(filtered);
});

// GET /api/attendance/grid?days=14 — pivoted history table: employee x date
router.get("/grid", async (req, res) => {
  const days = parseInt(req.query.days || "14", 10);
  const since = new Date();
  since.setDate(since.getDate() - days);

  const { data: employees, error: empErr } = await supabase
    .from("employees")
    .select("id, name, department")
    .eq("status", "active");
  if (empErr) return res.status(500).json({ message: empErr.message });

  const { data: records, error } = await supabase
    .from("attendance")
    .select("employee_id, date, status, time")
    .gte("date", since.toISOString().slice(0, 10));
  if (error) return res.status(500).json({ message: error.message });

  const grid = employees.map((emp) => ({
    employee: emp,
    days: records.filter((r) => r.employee_id === emp.id),
  }));
  res.json({ days, grid });
});

// POST /api/attendance — mark attendance (upsert per employee/date)
router.post("/", async (req, res) => {
  let { employee_id, date, time, status, notes } = req.body;

  // Non-admin users can only ever mark their own attendance —
  // resolve their linked employee record server-side, ignore any
  // employee_id sent from the client.
  if (!["admin", "manager"].includes(req.user.role)) {
    employee_id = await myEmployeeId(req.user.id);
    // If the user doesn't yet have an HR profile, create a minimal one
    // automatically so they can mark their attendance.
    if (!employee_id) {
      const { data: newEmp, error: empErr } = await supabase
        .from("employees")
        .insert([
          {
            user_id: req.user.id,
            name: req.user.full_name,
            department: req.user.department,
          },
        ])
        .select("id")
        .single();
      if (empErr) return res.status(500).json({ message: empErr.message });
      employee_id = newEmp.id;
    }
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
    .select("*, employees(name, department)")
    .single();

  if (error) return res.status(500).json({ message: error.message });
  res.status(201).json(data);
});

// PUT /api/attendance/:id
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
