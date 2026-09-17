const router = require("express").Router();
const supabase = require("../config/supabase");
const { requireAuth, requirePermission } = require("../middleware/auth");
const { notifyUser } = require("../utils/notify");
const { applyBranch, branchPayload } = require("../utils/branchContext");

router.use(requireAuth, requirePermission("leave"));

const PLANNED_LEAVE_TYPES = new Set(["annual", "casual", "unpaid"]);
const ALLOWED_LEAVE_TYPES = new Set([
  "annual",
  "sick",
  "casual",
  "unpaid",
  "emergency",
]);

function parseDateOnly(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
    ? null
    : date;
}

async function myEmployeeId(user, req) {
  const { data: linkedEmployee } = await supabase
    .from("employees")
    .select("id")
    .eq("user_id", user.id)
    .eq("branch_id", req.branchId)
    .maybeSingle();
  if (linkedEmployee?.id) return linkedEmployee.id;

  const email = user.email?.trim();
  if (!email) return null;

  const { data: emailEmployee } = await supabase
    .from("employees")
    .select("id, user_id")
    .ilike("email", email)
    .eq("branch_id", req.branchId)
    .is("user_id", null)
    .maybeSingle();
  if (!emailEmployee?.id) return null;

  if (!emailEmployee.user_id) {
    await supabase
      .from("employees")
      .update({ user_id: user.id, updated_at: new Date().toISOString() })
      .eq("id", emailEmployee.id);
  }

  return emailEmployee.id;
}

// GET /api/leaves — admin/manager: all; employee: own
router.get("/", async (req, res) => {
  let query = supabase
    .from("leaves")
    .select("*, employees(id, name, department)")
    .order("created_at", { ascending: false });
  query = applyBranch(query, req);
  if (!["admin", "manager"].includes(req.user.role)) {
    const empId = await myEmployeeId(req.user, req);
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
  const empId = await myEmployeeId(req.user, req);
  if (!empId)
    return res
      .status(400)
      .json({ message: "No employee profile linked to your account yet" });
  const { leave_type, start_date, end_date, reason } = req.body;
  const start = parseDateOnly(start_date);
  const end = parseDateOnly(end_date);
  const today = new Date();
  const todayDate = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
  );

  if (!ALLOWED_LEAVE_TYPES.has(leave_type))
    return res
      .status(400)
      .json({ message: "Please select a valid leave type." });
  if (!start || !end)
    return res
      .status(400)
      .json({ message: "Please provide valid leave dates." });
  if (end < start)
    return res
      .status(400)
      .json({ message: "End date cannot be before start date." });
  if (start < todayDate)
    return res
      .status(400)
      .json({ message: "Leave cannot be requested for a past date." });
  if (!String(reason || "").trim())
    return res
      .status(400)
      .json({ message: "Please provide a reason for your leave." });

  if (PLANNED_LEAVE_TYPES.has(leave_type)) {
    const earliestPlannedDate = new Date(todayDate);
    earliestPlannedDate.setUTCDate(earliestPlannedDate.getUTCDate() + 7);
    if (start < earliestPlannedDate)
      return res.status(400).json({
        message: "Planned leave must be requested at least 7 days in advance.",
      });
  }

  const { data: overlappingLeaves, error: overlapError } = await supabase
    .from("leaves")
    .select("id")
    .eq("employee_id", empId)
    .in("status", ["pending", "accepted"])
    .lte("start_date", end_date)
    .gte("end_date", start_date)
    .limit(1);
  if (overlapError)
    return res.status(500).json({ message: overlapError.message });
  if (overlappingLeaves?.length)
    return res
      .status(400)
      .json({ message: "These dates overlap with an existing leave request." });

  const { data, error } = await supabase
    .from("leaves")
    .insert([
      branchPayload(req, {
        employee_id: empId,
        requested_by: req.user.id,
        leave_type,
        start_date,
        end_date,
        reason,
      }),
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
      title:
        leave_type === "emergency"
          ? "Emergency leave reported"
          : "New leave request",
      message: `${data.employees?.name || req.user.full_name} requested ${leave_type} leave from ${start_date} to ${end_date}.`,
      related_id: data.id,
      branch_id: req.branchId,
    });
  }

  res.status(201).json(data);
});

// PATCH /api/leaves/:id — admin/manager accepts/rejects
router.patch("/:id", async (req, res) => {
  if (!["admin", "manager"].includes(req.user.role))
    return res.status(403).json({ message: "Not allowed" });
  const { status } = req.body;
  const { data, error } = await applyBranch(
    supabase.from("leaves").update({ status }).eq("id", req.params.id),
    req,
  )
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
      branch_id: req.branchId,
    });
  }
  res.json(data);
});

// DELETE /api/leaves/:id — admins can permanently remove a leave request
router.delete("/:id", async (req, res) => {
  if (req.user.role !== "admin")
    return res
      .status(403)
      .json({ message: "Only admins can delete leave requests" });

  const { error } = await applyBranch(
    supabase.from("leaves").delete().eq("id", req.params.id),
    req,
  );
  if (error) return res.status(500).json({ message: error.message });
  res.status(204).send();
});

module.exports = router;
