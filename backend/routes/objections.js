const router = require("express").Router();
const supabase = require("../config/supabase");
const { requireAuth, requirePermission } = require("../middleware/auth");
const { applyBranch, branchPayload } = require("../utils/branchContext");

router.use(requireAuth, requirePermission("objections"));

// GET /api/objections?search=
router.get("/", async (req, res) => {
  const { search } = req.query;
  let query = supabase
    .from("objections")
    .select("*, assignee:assigned_to(id, full_name)")
    .order("created_at", { ascending: false });
  query = applyBranch(query, req);
  if (search)
    query = query.or(
      `customer_name.ilike.%${search}%,objection.ilike.%${search}%`,
    );
  const { data, error } = await query;
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

// POST /api/objections
router.post("/", async (req, res) => {
  const { data, error } = await supabase
    .from("objections")
    .insert([branchPayload(req, req.body)])
    .select("*, assignee:assigned_to(id, full_name)")
    .single();
  if (error) return res.status(500).json({ message: error.message });
  res.status(201).json(data);
});

// PUT /api/objections/:id
router.put("/:id", async (req, res) => {
  const updates = branchPayload(req, {
    ...req.body,
    updated_at: new Date().toISOString(),
  });
  const { data, error } = await supabase
    .from("objections")
    .update(updates)
    .eq("id", req.params.id)
    .eq("branch_id", req.branchId)
    .select("*, assignee:assigned_to(id, full_name)")
    .single();
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

// DELETE /api/objections/:id
router.delete("/:id", async (req, res) => {
  const { error } = await supabase
    .from("objections")
    .delete()
    .eq("id", req.params.id)
    .eq("branch_id", req.branchId);
  if (error) return res.status(500).json({ message: error.message });
  res.json({ message: "Objection deleted" });
});

module.exports = router;
