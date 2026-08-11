const router = require("express").Router();
const supabase = require("../config/supabase");
const { requireAuth, requirePermission } = require("../middleware/auth");
const { notifyUser } = require("../utils/notify");

router.use(requireAuth, requirePermission("leave"));

async function myEmployeeId(userId) {
  const { data } = await supabase
    .from("employees")
    .select("id")
    .eq("user_id", userId)
    .single();
  return data?.id || null;
}

// GET /api/leaves — admin/manager: all; employee: own
router.get("/", async (req, res) => {
  let query = supabase
    .from("leaves")
    .select("*, employees(id, name, department)")
    .order("created_at", { ascending: false });
  if (!["admin", "manager"].includes(req.user.role)) {
    const empId = await myEmployeeId(req.user.id);
    query = query.eq(
      "employee_id",
      empId || "00000000-0000-0000-0000-000000000000",
    );
  }
  const { data, error } = await query;
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

// POST /api/leaves — employee requests leave
router.post("/", async (req, res) => {
  const empId = await myEmployeeId(req.user.id);
  if (!empId)
    return res
      .status(400)
      .json({ message: "No employee profile linked to your account yet" });
  const { leave_type, start_date, end_date, reason } = req.body;
  const { data, error } = await supabase
    .from("leaves")
    .insert([
      {
        employee_id: empId,
        requested_by: req.user.id,
        leave_type,
        start_date,
        end_date,
        reason,
      },
    ])
    .select("*, employees(name)")
    .single();
  if (error) return res.status(500).json({ message: error.message });

  // Notify every admin/manager that a new leave request needs review
  const io = req.app.get("io");
  const { data: admins } = await supabase
    .from("users")
    .select("id")
    .in("role", ["admin", "manager"])
    .eq("status", "active");
  for (const admin of admins || []) {
    if (admin.id === req.user.id) continue;
    await notifyUser(io, admin.id, {
      type: "leave",
      title: "New leave request",
      message: `${data.employees?.name || req.user.full_name} requested leave from ${start_date} to ${end_date}.`,
      related_id: data.id,
    });
  }

  res.status(201).json(data);
});

// PATCH /api/leaves/:id — admin/manager accepts/rejects
router.patch("/:id", async (req, res) => {
  if (!["admin", "manager"].includes(req.user.role))
    return res.status(403).json({ message: "Not allowed" });
  const { status } = req.body;
  const { data, error } = await supabase
    .from("leaves")
    .update({ status })
    .eq("id", req.params.id)
    .select("*, employees(user_id, name)")
    .single();
  if (error) return res.status(500).json({ message: error.message });

  if (data.employees?.user_id) {
    const io = req.app.get("io");
    await notifyUser(io, data.employees.user_id, {
      type: "leave",
      title: `Leave request ${status}`,
      message: `Your leave request has been ${status}.`,
      related_id: data.id,
    });
  }
  res.json(data);
});

module.exports = router;
