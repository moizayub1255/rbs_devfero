const router = require("express").Router();
const supabase = require("../config/supabase");
const { requireAuth, requirePermission } = require("../middleware/auth");
const { applyBranch, branchPayload } = require("../utils/branchContext");
const customerPayload = require("../utils/customerPayload");

router.use(requireAuth, requirePermission("customers"));

// GET /api/customers?search=&type=&status=
router.get("/", async (req, res) => {
  const { search, type, status } = req.query;
  let query = supabase
    .from("customers")
    .select(
      "*, assignee:assigned_to(id, full_name), creator:lead_created_by(id, full_name)",
    )
    .order("created_at", { ascending: false });
  query = applyBranch(query, req);

  if (!["admin", "manager"].includes(req.user.role))
    query = query.eq("assigned_to", req.user.id);
  if (search)
    query = query.or(
      `full_name.ilike.%${search}%,business_name.ilike.%${search}%`,
    );
  if (type && type !== "all") query = query.eq("account_type", type);
  if (status && status !== "all") query = query.eq("status", status);

  const { data, error } = await query;
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

// GET /api/customers/stats
router.get("/stats", async (req, res) => {
  let query = supabase.from("customers").select("status, account_type");
  query = applyBranch(query, req);
  if (!["admin", "manager"].includes(req.user.role))
    query = query.eq("assigned_to", req.user.id);
  const { data, error } = await query;
  if (error) return res.status(500).json({ message: error.message });

  res.json({
    total: data.length,
    lost: data.filter((c) => c.status === "lost").length,
    commercial: data.filter((c) => c.account_type === "commercial").length,
    domestic: data.filter((c) => c.account_type === "domestic").length,
  });
});

// POST /api/customers
router.post("/", async (req, res) => {
  const payload = branchPayload(req, {
    ...customerPayload(req.body),
    lead_created_by: req.body.lead_created_by || req.user.id,
  });
  const { data, error } = await supabase
    .from("customers")
    .insert([payload])
    .select()
    .single();
  if (error) return res.status(500).json({ message: error.message });
  res.status(201).json(data);
});

// PUT /api/customers/:id
router.put("/:id", async (req, res) => {
  const updates = branchPayload(req, {
    ...customerPayload(req.body),
    updated_at: new Date().toISOString(),
  });
  const { data, error } = await supabase
    .from("customers")
    .update(updates)
    .eq("id", req.params.id)
    .eq("branch_id", req.branchId)
    .select()
    .single();
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

// DELETE /api/customers/:id
router.delete("/:id", async (req, res) => {
  const { error } = await supabase
    .from("customers")
    .delete()
    .eq("id", req.params.id)
    .eq("branch_id", req.branchId);
  if (error) return res.status(500).json({ message: error.message });
  res.json({ message: "Customer deleted" });
});

module.exports = router;
