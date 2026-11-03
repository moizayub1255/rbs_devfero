const router = require("express").Router();
const supabase = require("../config/supabase");
const { requireAuth, requirePermission } = require("../middleware/auth");
const { applyBranch, branchPayload } = require("../utils/branchContext");

router.use(requireAuth, requirePermission("payroll"));

async function myEmployeeId(userId, req) {
  const { data } = await supabase
    .from("employees")
    .select("id")
    .eq("user_id", userId)
    .eq("branch_id", req.branchId)
    .single();
  return data?.id || null;
}

router.get("/", async (req, res) => {
  const { search, month } = req.query;
  let query = supabase
    .from("payroll")
    .select("*, employees(id, name, department)")
    .order("created_at", { ascending: false });
  query = applyBranch(query, req);

  if (!["admin", "manager"].includes(req.user.role)) {
    const empId = await myEmployeeId(req.user.id, req);
    query = query.eq(
      "employee_id",
      empId || "00000000-0000-0000-0000-000000000000",
    );
  }
  if (month) query = query.eq("month", month);

  const { data, error } = await query;
  if (error) return res.status(500).json({ message: error.message });
  const filtered = search
    ? data.filter((r) =>
        r.employees?.name?.toLowerCase().includes(search.toLowerCase()),
      )
    : data;
  res.json(filtered);
});

router.post("/", async (req, res) => {
  if (!["admin", "manager"].includes(req.user.role))
    return res.status(403).json({ message: "Not allowed" });
  const {
    employee_id,
    month,
    period_start,
    period_end,
    transfer_date,
    base,
    bonus,
    commission,
    commission_month,
    deduction,
    status,
    admin_note,
  } = req.body;
  const { data: employee } = await supabase
    .from("employees")
    .select("id")
    .eq("id", employee_id)
    .eq("branch_id", req.branchId)
    .maybeSingle();
  if (!employee)
    return res
      .status(403)
      .json({ message: "Employee is outside the active office." });
  const { data, error } = await supabase
    .from("payroll")
    .insert([
      branchPayload(req, {
        employee_id,
        month,
        period_start,
        period_end,
        transfer_date,
        base,
        bonus,
        commission,
        commission_month,
        deduction,
        status,
        admin_note,
      }),
    ])
    .select("*, employees(name, department)")
    .single();
  if (error) return res.status(500).json({ message: error.message });
  res.status(201).json(data);
});

router.put("/:id", async (req, res) => {
  if (!["admin", "manager"].includes(req.user.role))
    return res.status(403).json({ message: "Not allowed" });
  const {
    employee_id,
    month,
    period_start,
    period_end,
    transfer_date,
    base,
    bonus,
    commission,
    commission_month,
    deduction,
    status,
    admin_note,
  } = req.body;
  const { data: employee } = await supabase
    .from("employees")
    .select("id")
    .eq("id", employee_id)
    .eq("branch_id", req.branchId)
    .maybeSingle();
  if (!employee)
    return res
      .status(403)
      .json({ message: "Employee is outside the active office." });
  const { data, error } = await supabase
    .from("payroll")
    .update(
      branchPayload(req, {
        employee_id,
        month,
        period_start,
        period_end,
        transfer_date,
        base,
        bonus,
        commission,
        commission_month,
        deduction,
        status,
        admin_note,
      }),
    )
    .eq("id", req.params.id)
    .eq("branch_id", req.branchId)
    .select("*, employees(name, department)")
    .single();
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

// DELETE /api/payroll/:id — admins can permanently remove a payroll record
router.delete("/:id", async (req, res) => {
  if (req.user.role !== "admin")
    return res
      .status(403)
      .json({ message: "Only admins can delete payroll records" });

  const { error } = await supabase
    .from("payroll")
    .delete()
    .eq("id", req.params.id)
    .eq("branch_id", req.branchId);
  if (error) return res.status(500).json({ message: error.message });
  res.status(204).send();
});

// Employee updates ONLY their own note, on their own payroll row
router.patch("/:id/note", async (req, res) => {
  const { employee_note } = req.body;
  const empId = await myEmployeeId(req.user.id, req);

  let query = supabase
    .from("payroll")
    .update({ employee_note })
    .eq("id", req.params.id);
  query = query.eq("branch_id", req.branchId);
  if (!["admin", "manager"].includes(req.user.role))
    query = query.eq(
      "employee_id",
      empId || "00000000-0000-0000-0000-000000000000",
    );

  const { data, error } = await query
    .select("*, employees(name, department)")
    .single();
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

router.get("/export/csv", async (req, res) => {
  const { month } = req.query;
  let query = applyBranch(
    supabase.from("payroll").select("*, employees(name)"),
    req,
  );
  if (month) query = query.eq("month", month);
  const { data, error } = await query;
  if (error) return res.status(500).json({ message: error.message });
  const rows = data.map((r) =>
    [
      r.employees?.name,
      r.month,
      r.period_start,
      r.period_end,
      r.transfer_date,
      r.base,
      r.bonus,
      r.commission,
      r.commission_month,
      r.deduction,
      r.net_pay,
      r.status,
    ].join(","),
  );
  const csv = [
    "Employee,Payroll Month,Period Start,Period End,Transfer Date,Base,Bonus,Commission,Commission Earned Month,Deduction,NetPay,Status",
    ...rows,
  ].join("\n");
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=payroll.csv");
  res.send(csv);
});

module.exports = router;
