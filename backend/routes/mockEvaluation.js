const router = require("express").Router();
const supabase = require("../config/supabase");
const { requireAuth } = require("../middleware/auth");
const { applyBranch, branchPayload } = require("../utils/branchContext");

const CANDIDATE_FIELDS = ["sr_number", "date", "name", "mobile_number"];

const HR_FIELDS = [
  "employee_salary_expectation",
  "hr_communication_skills",
  "hr_english_fluency",
  "hr_confidence_professionalism",
  "hr_listening_understanding",
  "hr_salary_suggestion",
  "hr_suggestion",
  "hr_remarks",
];

const MANAGEMENT_FIELDS = [
  "personality",
  "trainer_communication_skills",
  "trainer_english_fluency",
  "trainer_confidence_professionalism",
  "trainer_listening_understanding",
  "sales_attitude",
  "punctuality",
  "trainer_product_knowledge",
  "overall_performance",
  "trainer_suggestion",
  "trainer_salary_suggestion",
  "trainer_remarks",
];

const ADMIN_FIELDS = [
  "opening_introduction",
  "communication_skills",
  "english_fluency",
  "confidence_professionalism",
  "listening_understanding",
  "sales_pitch",
  "customer_handling",
  "product_knowledge",
  "closing_ability",
  "director_decision",
  "director_salary_suggestion",
  "director_remarks",
  "final_verdict",
  "final_suggested_salary",
  "final_remarks",
];

const VALID_SCORES = ["Poor", "Average", "Good", "Excellent"];
const VALID_DECISIONS = ["Reject", "Hold", "Hire"];

function evaluatorRole(user) {
  const department = (user.department || "").toLowerCase();
  if (user.role === "admin") return "admin";
  if (department === "hr") return "hr";
  if (user.role === "manager" || department === "management")
    return "management";
  return null;
}

function fieldsForRole(role) {
  if (role === "admin") return [...CANDIDATE_FIELDS, ...ADMIN_FIELDS];
  if (role === "hr") return [...CANDIDATE_FIELDS, ...HR_FIELDS];
  if (role === "management") return [...CANDIDATE_FIELDS, ...MANAGEMENT_FIELDS];
  return [];
}

function visibleRecord(row, role) {
  if (role === "admin") return row;
  const fields = [
    "id",
    "created_by",
    "branch_id",
    "created_at",
    "updated_at",
    ...fieldsForRole(role),
  ];
  return Object.fromEntries(fields.map((field) => [field, row[field]]));
}

function normalizePayload(req, payload = {}) {
  const next = { ...payload };
  const role = evaluatorRole(req.user);
  const allowed = new Set([
    ...fieldsForRole(role),
    "created_by",
    "updated_at",
    "branch_id",
  ]);

  Object.keys(next).forEach((key) => {
    if (!allowed.has(key)) delete next[key];
  });

  Object.keys(next).forEach((key) => {
    const value = next[key];
    if (value === "" || value === null) {
      next[key] = null;
    }
  });

  const scoreKeys = [
    "hr_communication_skills",
    "hr_english_fluency",
    "hr_confidence_professionalism",
    "hr_listening_understanding",
    "personality",
    "trainer_communication_skills",
    "trainer_english_fluency",
    "trainer_confidence_professionalism",
    "trainer_listening_understanding",
    "sales_attitude",
    "punctuality",
    "trainer_product_knowledge",
    "overall_performance",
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

  [
    "hr_suggestion",
    "trainer_suggestion",
    "director_decision",
    "final_verdict",
  ].forEach((key) => {
    if (next[key] && !VALID_DECISIONS.includes(next[key])) {
      delete next[key];
    }
  });

  [
    "employee_salary_expectation",
    "hr_salary_suggestion",
    "trainer_salary_suggestion",
    "director_salary_suggestion",
    "final_suggested_salary",
  ].forEach((key) => {
    if (next[key] !== undefined && next[key] !== null) {
      next[key] = Number(next[key]) || 0;
    }
  });

  next.updated_at = new Date().toISOString();
  return next;
}

router.use(requireAuth);

router.get("/", async (req, res) => {
  const role = evaluatorRole(req.user);
  if (!role) {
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
  res.json((data || []).map((row) => visibleRecord(row, role)));
});

router.post("/", async (req, res) => {
  if (!evaluatorRole(req.user)) {
    return res
      .status(403)
      .json({ message: "Access restricted to management/admin roles." });
  }

  const payload = branchPayload(req, {
    ...req.body,
    created_by: req.user.id,
  });

  const safePayload = normalizePayload(req, payload);

  let existingQuery = supabase
    .from("mock_candidates")
    .select("*")
    .eq("branch_id", req.branchId)
    .eq("sr_number", safePayload.sr_number)
    .limit(1);
  const { data: existingRows, error: existingError } = await existingQuery;
  if (existingError)
    return res.status(500).json({ message: existingError.message });

  if (existingRows?.[0]) {
    const incoming = Object.fromEntries(
      Object.entries(req.body).filter(
        ([, value]) => value !== "" && value !== null && value !== undefined,
      ),
    );
    const updatePayload = normalizePayload(req, {
      ...existingRows[0],
      ...incoming,
      created_by: existingRows[0].created_by || req.user.id,
    });
    const { data, error } = await supabase
      .from("mock_candidates")
      .update(updatePayload)
      .eq("id", existingRows[0].id)
      .eq("branch_id", req.branchId)
      .select()
      .single();

    if (error) return res.status(500).json({ message: error.message });
    return res.status(200).json(visibleRecord(data, evaluatorRole(req.user)));
  }

  const { data, error } = await supabase
    .from("mock_candidates")
    .insert([safePayload])
    .select()
    .single();

  if (error) return res.status(500).json({ message: error.message });
  res.status(201).json(visibleRecord(data, evaluatorRole(req.user)));
});

router.put("/:id", async (req, res) => {
  if (!evaluatorRole(req.user)) {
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
  res.json(visibleRecord(data, evaluatorRole(req.user)));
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
