const router = require("express").Router();
const supabase = require("../config/supabase");
const { requireAuth, requirePermission } = require("../middleware/auth");
const { applyBranch, branchPayload } = require("../utils/branchContext");

router.use(requireAuth, requirePermission("employees"));

// GET /api/employees?search=
router.get("/", async (req, res) => {
  const { search } = req.query;
  let query = supabase
    .from("employees")
    .select("*")
    .order("created_at", { ascending: false });
  query = applyBranch(query, req);
  if (search)
    query = query.or(
      `name.ilike.%${search}%,designation.ilike.%${search}%,department.ilike.%${search}%,email.ilike.%${search}%`,
    );
  const { data, error } = await query;
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

// GET /api/employees/:id
router.get("/:id", async (req, res) => {
  const { data, error } = await supabase
    .from("employees")
    .select("*")
    .eq("id", req.params.id)
    .eq("branch_id", req.branchId)
    .single();
  if (error) return res.status(404).json({ message: "Employee not found" });
  res.json(data);
});

async function resolveUserLink(payload) {
  if (payload.user_id) return payload.user_id;
  if (!payload.email) return null;

  const { data: matchingUser, error } = await supabase
    .from("users")
    .select("id")
    .ilike("email", payload.email.trim())
    .maybeSingle();

  if (error && error.code !== "PGRST116") {
    console.error("Employee user lookup failed:", error.message);
  }

  return matchingUser?.id || null;
}

async function disableLinkedUserOnTermination(userId, employeeStatus) {
  if (!userId || employeeStatus !== "terminated") return;

  const { data: currentUser, error: currentUserError } = await supabase
    .from("users")
    .select("session_version")
    .eq("id", userId)
    .single();

  if (currentUserError) {
    console.error("Linked user lookup failed during termination:", currentUserError.message);
    return;
  }

  const { error } = await supabase
    .from("users")
    .update({
      status: "inactive",
      session_version: (currentUser.session_version || 0) + 1,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);

  if (error) {
    console.error("Failed to disable linked user on termination:", error.message);
  }
}

// POST /api/employees
router.post("/", async (req, res) => {
  const payload = { ...req.body };
  payload.user_id = await resolveUserLink(payload);
  const record = branchPayload(req, payload);

  const { data, error } = await supabase
    .from("employees")
    .insert([record])
    .select()
    .single();
  if (error) return res.status(500).json({ message: error.message });
  await disableLinkedUserOnTermination(data.user_id, data.status);
  res.status(201).json(data);
});

// PUT /api/employees/:id
router.put("/:id", async (req, res) => {
  const updates = { ...req.body, updated_at: new Date().toISOString() };
  updates.user_id = updates.user_id || (await resolveUserLink(updates));
  const scopedUpdates = branchPayload(req, updates);
  const { data, error } = await supabase
    .from("employees")
    .update(scopedUpdates)
    .eq("id", req.params.id)
    .eq("branch_id", req.branchId)
    .select()
    .single();
  if (error) return res.status(500).json({ message: error.message });
  await disableLinkedUserOnTermination(data.user_id, data.status);
  res.json(data);
});

// DELETE /api/employees/:id — archive the profile without deleting history
router.delete("/:id", async (req, res) => {
  const { data, error } = await supabase
    .from("employees")
    .update({ status: "resigned", updated_at: new Date().toISOString() })
    .eq("id", req.params.id)
    .eq("branch_id", req.branchId)
    .select()
    .single();
  if (error) return res.status(500).json({ message: error.message });
  res.json({ message: "Employee archived", employee: data });
});

// GET /api/employees/export/csv
router.get("/export/csv", async (req, res) => {
  const { data, error } = await applyBranch(
    supabase.from("employees").select("*"),
    req,
  );
  if (error) return res.status(500).json({ message: error.message });
  const headers = Object.keys(data[0] || { name: "", email: "" });
  const rows = data.map((row) =>
    headers.map((h) => JSON.stringify(row[h] ?? "")).join(","),
  );
  const csv = [headers.join(","), ...rows].join("\n");
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=employees.csv");
  res.send(csv);
});

module.exports = router;
