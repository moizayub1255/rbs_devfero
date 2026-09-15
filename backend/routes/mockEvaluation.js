const router = require("express").Router();
const supabase = require("../config/supabase");
const { requireAuth } = require("../middleware/auth");
const { applyBranch, branchPayload } = require("../utils/branchContext");

const MANAGEMENT_FIELDS = [
  "sr_number",
  "date",
  "name",
  "mobile_number",
  "opening_introduction",
  "communication_skills",
  "english_fluency",
  "confidence_professionalism",
  "listening_understanding",
  "sales_pitch",
  "customer_handling",
  "product_knowledge",
  "closing_ability",
];

const ADMIN_FIELDS = [
  "director_decision",
  "director_salary_suggestion",
  "director_remarks",
  "final_verdict",
  "final_suggested_salary",
  "final_remarks",
];

const VALID_SCORES = ["Poor", "Average", "Good", "Excellent"];
const VALID_DECISIONS = ["Reject", "Hold", "Hire"];

function normalizePayload(req, payload = {}) {
  const next = { ...payload };
  Object.keys(next).forEach((key) => {
    const value = next[key];
    if (value === "" || value === null) {
      next[key] = null;
    }
  });

  if (req.user.role === "manager") {
    Object.keys(next).forEach((key) => {
      const isAllowed =
        MANAGEMENT_FIELDS.includes(key) ||
        key === "created_by" ||
        key === "updated_at" ||
        key === "branch_id";
      if (!isAllowed) delete next[key];
    });
  }

  if (req.user.role !== "admin") {
    Object.keys(next).forEach((key) => {
      if (ADMIN_FIELDS.includes(key)) delete next[key];
    });
  }

  const scoreKeys = [
    "opening_introduction",
    "communication_skills",
    "english_fluency",
    "confidence_professionalism",
    "listening_understanding",
    "sales_pitch",
    "customer_handling",
    "product_knowledge",
    "closing_ability",
  ];

  scoreKeys.forEach((key) => {
    if (next[key] && !VALID_SCORES.includes(next[key])) {
      delete next[key];
    }
  });

  ["director_decision", "final_verdict"].forEach((key) => {
    if (next[key] && !VALID_DECISIONS.includes(next[key])) {
      delete next[key];
    }
  });

  if (
    next.director_salary_suggestion !== undefined &&
    next.director_salary_suggestion !== null
  ) {
    next.director_salary_suggestion =
      Number(next.director_salary_suggestion) || 0;
  }
  if (
    next.final_suggested_salary !== undefined &&
    next.final_suggested_salary !== null
  ) {
    next.final_suggested_salary = Number(next.final_suggested_salary) || 0;
  }

  next.updated_at = new Date().toISOString();
  return next;
}

router.use(requireAuth);

router.get("/", async (req, res) => {
  if (!["admin", "manager"].includes(req.user.role)) {
    return res
      .status(403)
      .json({ message: "Access restricted to management/admin roles." });
  }

  let query = supabase
    .from("mock_candidates")
    .select("*")
    .order("date", { ascending: false });

  query = applyBranch(query, req);

  const { data, error } = await query;
  if (error) return res.status(500).json({ message: error.message });
  res.json(data || []);
});

router.post("/", async (req, res) => {
  if (!["admin", "manager"].includes(req.user.role)) {
    return res
      .status(403)
      .json({ message: "Access restricted to management/admin roles." });
  }

  const payload = branchPayload(req, {
    ...req.body,
    created_by: req.user.id,
  });

  const safePayload = normalizePayload(req, payload);

  const { data, error } = await supabase
    .from("mock_candidates")
    .insert([safePayload])
    .select()
    .single();

  if (error) return res.status(500).json({ message: error.message });
  res.status(201).json(data);
});

router.put("/:id", async (req, res) => {
  if (!["admin", "manager"].includes(req.user.role)) {
    return res
      .status(403)
      .json({ message: "Access restricted to management/admin roles." });
  }

  const { data: existing, error: existingError } = await applyBranch(
    supabase.from("mock_candidates").select("*").eq("id", req.params.id),
    req,
  ).maybeSingle();

  if (existingError && existingError.code !== "PGRST116") {
    return res.status(500).json({ message: existingError.message });
  }
  if (!existing)
    return res.status(404).json({ message: "Candidate record not found" });

  const safePayload = normalizePayload(req, {
    ...existing,
    ...req.body,
    created_by: existing.created_by || req.user.id,
  });

  const { data, error } = await supabase
    .from("mock_candidates")
    .update(safePayload)
    .eq("id", req.params.id)
    .eq("branch_id", req.branchId)
    .select()
    .single();

  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

router.delete("/:id", async (req, res) => {
  if (req.user.role !== "admin") {
    return res
      .status(403)
      .json({ message: "Only admin can delete evaluation records." });
  }

  const { error } = await applyBranch(
    supabase.from("mock_candidates").delete().eq("id", req.params.id),
    req,
  );

  if (error) return res.status(500).json({ message: error.message });
  res.json({ message: "Candidate evaluation deleted" });
});

module.exports = router;
