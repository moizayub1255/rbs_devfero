const router = require("express").Router();
const supabase = require("../config/supabase");
const { requireAuth, requirePermission } = require("../middleware/auth");
const { notifyUser } = require("../utils/notify");
const { applyBranch, branchPayload } = require("../utils/branchContext");

router.use(requireAuth, requirePermission("leads"));

const KEYWORDS = [
  "followup",
  "follow-up",
  "follow up",
  "objection",
  "objections",
];

async function maybeCreateKeywordTask(lead, req, oldNotes = "") {
  const notes = (lead.notes || "").toLowerCase();
  const oldLower = (oldNotes || "").toLowerCase();
  const hit = KEYWORDS.find((k) => notes.includes(k) && !oldLower.includes(k));
  if (!hit) return;

  const io = req.app.get("io");
  const { data: task } = await supabase
    .from("tasks")
    .insert([
      branchPayload(req, {
        description: `[Auto] ${hit.includes("object") ? "Objection" : "Follow-up"} needed for lead "${lead.name}" (${lead.business || "N/A"})`,
        assigned_to: lead.assigned_to || req.user.id,
        assigned_by: req.user.id,
        team: hit.includes("object") ? "Objections" : "Sales",
        priority: "medium",
        status: "not_started",
        notes: lead.notes,
      }),
    ])
    .select()
    .single();

  if (task?.assigned_to) {
    await notifyUser(io, task.assigned_to, {
      type: "task",
      title: "New task auto-created from a lead",
      message: task.description,
      related_id: task.id,
      branch_id: task.branch_id,
    });
  }
}

async function maybeCreateCallbackTask(lead, req, oldCallbackDate) {
  if (!lead.callback_date || lead.callback_date === oldCallbackDate) return;
  const io = req.app.get("io");
  const { data: task } = await supabase
    .from("tasks")
    .insert([
      branchPayload(req, {
        description: `Callback: ${lead.name} (${lead.business || "N/A"})`,
        assigned_to: lead.assigned_to || req.user.id,
        assigned_by: req.user.id,
        team: "Sales",
        due_date: lead.callback_date,
        due_time: lead.callback_time,
        priority: "high",
        status: "not_started",
      }),
    ])
    .select()
    .single();

  if (task?.assigned_to) {
    await notifyUser(io, task.assigned_to, {
      type: "task",
      title: "Callback scheduled",
      message: task.description,
      related_id: task.id,
      branch_id: task.branch_id,
    });
  }
}

router.get("/", async (req, res) => {
  const { search, type, stage, assigned_to, created_by } = req.query;
  let query = supabase
    .from("leads")
    .select(
      "*, assignee:assigned_to(id, full_name), creator:created_by(id, full_name)",
    )
    .order("created_at", { ascending: false });
  query = applyBranch(query, req);

  if (!["admin", "manager"].includes(req.user.role))
    query = query.eq("assigned_to", req.user.id);
  if (search)
    query = query.or(`name.ilike.%${search}%,business.ilike.%${search}%`);
  if (type && type !== "all") query = query.eq("type", type);
  if (stage && stage !== "all") query = query.eq("stage", stage);
  if (assigned_to && assigned_to !== "all")
    query = query.eq("assigned_to", assigned_to);
  if (created_by && created_by !== "all")
    query = query.eq("created_by", created_by);

  const { data, error } = await query;
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

router.get("/stats", async (req, res) => {
  let query = supabase.from("leads").select("stage");
  query = applyBranch(query, req);
  if (!["admin", "manager"].includes(req.user.role))
    query = query.eq("assigned_to", req.user.id);
  const { data, error } = await query;
  if (error) return res.status(500).json({ message: error.message });
  const stats = {
    total: data.length,
    new: 0,
    contacted: 0,
    quoted: 0,
    negotiating: 0,
    lost: 0,
    no_stage: 0,
    sale_done: 0,
  };
  data.forEach((l) => {
    stats[l.stage] = (stats[l.stage] || 0) + 1;
  });
  res.json(stats);
});

router.post("/", async (req, res) => {
  const payload = branchPayload(req, {
    ...req.body,
    created_by: req.body.created_by || req.user.id,
  });
  const { data, error } = await supabase
    .from("leads")
    .insert([payload])
    .select()
    .single();
  if (error) return res.status(500).json({ message: error.message });

  await maybeCreateKeywordTask(data, req, "");
  await maybeCreateCallbackTask(data, req, null);

  res.status(201).json(data);
});

router.put("/:id", async (req, res) => {
  const { data: existing } = await applyBranch(
    supabase.from("leads").select("*").eq("id", req.params.id),
    req,
  ).single();
  const updates = branchPayload(req, {
    ...req.body,
    updated_at: new Date().toISOString(),
  });

  const { data, error } = await supabase
    .from("leads")
    .update(updates)
    .eq("id", req.params.id)
    .eq("branch_id", req.branchId)
    .select()
    .single();
  if (error) return res.status(500).json({ message: error.message });

  await maybeCreateKeywordTask(data, req, existing?.notes || "");
  await maybeCreateCallbackTask(data, req, existing?.callback_date || null);

  // Sale Done -> auto-create customer, remove the lead
  if (data.stage === "sale_done" && existing?.stage !== "sale_done") {
    await supabase.from("customers").insert([
      branchPayload(req, {
        full_name: data.name,
        business_name: data.business,
        address: data.address,
        phone: data.phone,
        email: data.email,
        account_type: data.type === "domestic" ? "domestic" : "commercial",
        fuel_type: data.fuel,
        supplier: data.supplier,
        assigned_to: data.assigned_to,
        lead_created_by: data.created_by,
        monthly_value: data.monthly_value || 0,
        notes: data.notes,
        status: "active",
      }),
    ]);
    await supabase
      .from("leads")
      .delete()
      .eq("id", req.params.id)
      .eq("branch_id", req.branchId);
    return res.json({ ...data, converted: true });
  }

  res.json(data);
});

router.delete("/:id", async (req, res) => {
  const { error } = await applyBranch(
    supabase.from("leads").delete().eq("id", req.params.id),
    req,
  );
  if (error) return res.status(500).json({ message: error.message });
  res.json({ message: "Lead deleted" });
});

module.exports = router;
