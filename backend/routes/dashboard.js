const router = require("express").Router();
const supabase = require("../config/supabase");
const { requireAuth } = require("../middleware/auth");

router.use(requireAuth);

// GET /api/dashboard/summary
// Admin/Manager -> org-wide numbers. Everyone else -> only their own.
router.get("/summary", async (req, res) => {
  try {
    const isAdmin = ["admin", "manager"].includes(req.user.role);

    const [
      { count: totalLeads },
      { count: totalCustomers },
      { count: teamSize },
    ] = await Promise.all([
      isAdmin
        ? supabase.from("leads").select("*", { count: "exact", head: true })
        : supabase
            .from("leads")
            .select("*", { count: "exact", head: true })
            .eq("assigned_to", req.user.id),
      isAdmin
        ? supabase.from("customers").select("*", { count: "exact", head: true })
        : supabase
            .from("customers")
            .select("*", { count: "exact", head: true })
            .eq("assigned_to", req.user.id),
      supabase
        .from("employees")
        .select("*", { count: "exact", head: true })
        .eq("status", "active"),
    ]);

    const today = new Date().toISOString().slice(0, 10);
    const { count: presentToday } = await supabase
      .from("attendance")
      .select("*", { count: "exact", head: true })
      .eq("date", today)
      .in("status", ["present", "late"]);

    let myTasksQuery = supabase
      .from("tasks")
      .select("*", { count: "exact", head: true })
      .neq("status", "completed");
    if (!isAdmin) myTasksQuery = myTasksQuery.eq("assigned_to", req.user.id);
    const { count: myTasks } = await myTasksQuery;

    let myAttendanceStatus = null;
    const { data: employee } = await supabase
      .from("employees")
      .select("id")
      .eq("user_id", req.user.id)
      .single();
    if (employee) {
      const { data: att } = await supabase
        .from("attendance")
        .select("status")
        .eq("employee_id", employee.id)
        .eq("date", today)
        .single();
      myAttendanceStatus = att?.status || "not_marked";
    }

    // Recent leads
    let recentLeadsQuery = supabase
      .from("leads")
      .select("id, name, business, stage, date")
      .order("created_at", { ascending: false })
      .limit(5);
    if (!isAdmin)
      recentLeadsQuery = recentLeadsQuery.eq("assigned_to", req.user.id);
    const { data: recentLeads } = await recentLeadsQuery;

    // My/recent tasks
    let recentTasksQuery = supabase
      .from("tasks")
      .select("id, description, priority, status")
      .order("created_at", { ascending: false })
      .limit(5);
    if (!isAdmin)
      recentTasksQuery = recentTasksQuery.eq("assigned_to", req.user.id);
    const { data: recentTasks } = await recentTasksQuery;

    let myPayrolls = [];
    if (employee) {
      const { data: payrolls } = await supabase
        .from("payroll")
        .select(
          "id, month, period_start, period_end, transfer_date, base, bonus, commission, commission_month, deduction, net_pay, status",
        )
        .eq("employee_id", employee.id)
        .order("created_at", { ascending: false })
        .limit(3);
      myPayrolls = payrolls || [];
    }

    res.json({
      total_leads: totalLeads || 0,
      total_customers: totalCustomers || 0,
      my_tasks: myTasks || 0,
      my_attendance: myAttendanceStatus,
      team_size: teamSize || 0,
      present_today: presentToday || 0,
      recent_leads: recentLeads || [],
      recent_tasks: recentTasks || [],
      my_payrolls: myPayrolls,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load dashboard summary" });
  }
});

module.exports = router;
