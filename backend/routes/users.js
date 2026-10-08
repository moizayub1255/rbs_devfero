const router = require("express").Router();
const supabase = require("../config/supabase");
const { requireAuth, requireRole } = require("../middleware/auth");
const { hashPassword, sanitizeUser } = require("../utils/authUtils");
const { branchId } = require("../utils/branchContext");

const DEFAULT_PERMISSIONS = {
  dashboard: true,
  tasks: true,
  objections: true,
  attendance: true,
  leave: true,
  payroll: true,
  team_chat: true,
  employees: false,
  leads: false,
  customers: false,
  manage_logins: false,
};

async function requireUserInBranch(req, res, userId) {
  const { data } = await supabase
    .from("user_branch_access")
    .select("user_id")
    .eq("user_id", userId)
    .eq("branch_id", branchId(req))
    .maybeSingle();
  if (!data) {
    res.status(404).json({ message: "User is not part of the active office." });
    return false;
  }
  return true;
}

router.use(requireAuth);

// GET /api/users  (list + search) — admin/manager only
router.get("/", requireRole("admin", "manager"), async (req, res) => {
  const { search } = req.query;
  let query = supabase
    .from("users")
    .select("*")
    .order("created_at", { ascending: false });
  const { data: branchUsers } = await supabase
    .from("user_branch_access")
    .select("user_id")
    .eq("branch_id", branchId(req));
  const visibleUserIds = (branchUsers || []).map((row) => row.user_id);
  query = query.in(
    "id",
    visibleUserIds.length
      ? visibleUserIds
      : ["00000000-0000-0000-0000-000000000000"],
  );
  if (search)
    query = query.or(`full_name.ilike.%${search}%,email.ilike.%${search}%`);
  const { data, error } = await query;
  if (error) return res.status(500).json({ message: error.message });
  const rows = await Promise.all(
    data.map(async (user) => {
      const { data: access } = await supabase
        .from("user_branch_access")
        .select("branch_id")
        .eq("user_id", user.id);
      return {
        ...sanitizeUser(user),
        branch_ids: (access || []).map((row) => row.branch_id),
      };
    }),
  );
  res.json(rows);
});

// POST /api/users — create a new login
router.post("/", requireRole("admin", "manager"), async (req, res) => {
  try {
    const {
      full_name,
      email,
      password,
      role,
      department,
      branch_ids = [],
    } = req.body;
    if (!full_name || !email || !password) {
      return res
        .status(400)
        .json({ message: "Full name, email and password are required" });
    }
    const password_hash = await hashPassword(password);
    const defaultBranchId =
      req.user.role === "admin" && branch_ids[0]
        ? branch_ids[0]
        : branchId(req);
    const { data, error } = await supabase
      .from("users")
      .insert([
        {
          full_name,
          email: email.trim().toLowerCase(),
          password_hash,
          role: role || "employee",
          department: department || "General",
          default_branch_id: defaultBranchId,
          permissions: DEFAULT_PERMISSIONS,
        },
      ])
      .select()
      .single();
    if (error) {
      if (error.code === "23505")
        return res
          .status(409)
          .json({ message: "A user with this email already exists" });
      return res.status(500).json({ message: error.message });
    }
    const accessIds =
      req.user.role === "admin" &&
      Array.isArray(branch_ids) &&
      branch_ids.length
        ? [...new Set(branch_ids)]
        : [defaultBranchId];
    const { error: accessError } = await supabase
      .from("user_branch_access")
      .insert(accessIds.map((branch_id) => ({ user_id: data.id, branch_id })));
    if (accessError)
      return res.status(500).json({ message: accessError.message });
    res.status(201).json(sanitizeUser(data));
  } catch (err) {
    res.status(500).json({ message: "Failed to create login" });
  }
});

// PUT /api/users/:id — edit name/email/password/role/department
router.put("/:id", requireRole("admin", "manager"), async (req, res) => {
  if (!(await requireUserInBranch(req, res, req.params.id))) return;
  const { full_name, email, password, role, department, branch_ids } = req.body;
  const updates = {};
  if (full_name) updates.full_name = full_name;
  if (email) updates.email = email.trim().toLowerCase();
  if (role) updates.role = role;
  if (department) updates.department = department;
  if (
    req.user.role === "admin" &&
    Array.isArray(branch_ids) &&
    branch_ids.length
  ) {
    updates.default_branch_id = branch_ids[0];
  }
  if (password) {
    updates.password_hash = await hashPassword(password);
    const { data: currentUser, error: currentUserError } = await supabase
      .from("users")
      .select("session_version")
      .eq("id", req.params.id)
      .single();
    if (currentUserError)
      return res.status(404).json({ message: "User not found" });
    updates.session_version = (currentUser.session_version || 0) + 1;
  }
  updates.updated_at = new Date().toISOString();

  const { data, error } = await supabase
    .from("users")
    .update(updates)
    .eq("id", req.params.id)
    .select()
    .single();
  if (error) return res.status(500).json({ message: error.message });
  if (
    req.user.role === "admin" &&
    Array.isArray(branch_ids) &&
    branch_ids.length
  ) {
    await supabase
      .from("user_branch_access")
      .delete()
      .eq("user_id", req.params.id);
    const { error: accessError } = await supabase
      .from("user_branch_access")
      .insert(
        [...new Set(branch_ids)].map((branch_id) => ({
          user_id: req.params.id,
          branch_id,
        })),
      );
    if (accessError)
      return res.status(500).json({ message: accessError.message });
  }
  res.json(sanitizeUser(data));
});

// PATCH /api/users/:id/permissions
router.patch(
  "/:id/permissions",
  requireRole("admin", "manager"),
  async (req, res) => {
    if (!(await requireUserInBranch(req, res, req.params.id))) return;
    const { permissions } = req.body;
    if (!permissions)
      return res
        .status(400)
        .json({ message: "permissions object is required" });
    const { data, error } = await supabase
      .from("users")
      .update({ permissions, updated_at: new Date().toISOString() })
      .eq("id", req.params.id)
      .select()
      .single();
    if (error) return res.status(500).json({ message: error.message });
    res.json(sanitizeUser(data));
  },
);

// PATCH /api/users/:id/status — enable / disable login
router.patch(
  "/:id/status",
  requireRole("admin", "manager"),
  async (req, res) => {
    if (!(await requireUserInBranch(req, res, req.params.id))) return;
    const { status } = req.body; // 'active' | 'inactive' | 'terminated'
    if (!["active", "inactive", "terminated"].includes(status))
      return res.status(400).json({ message: "Invalid status" });
    const updates = { status };
    if (["inactive", "terminated"].includes(status)) {
      const { data: currentUser, error: currentUserError } = await supabase
        .from("users")
        .select("session_version")
        .eq("id", req.params.id)
        .single();
      if (currentUserError)
        return res.status(404).json({ message: "User not found" });
      updates.session_version = (currentUser.session_version || 0) + 1;
    }
    const { data, error } = await supabase
      .from("users")
      .update(updates)
      .eq("id", req.params.id)
      .select()
      .single();
    if (error) return res.status(500).json({ message: error.message });
    res.json(sanitizeUser(data));
  },
);

// DELETE /api/users/:id
router.delete("/:id", requireRole("admin", "manager"), async (req, res) => {
  if (!(await requireUserInBranch(req, res, req.params.id))) return;
  const { error } = await supabase.rpc("delete_user_account", {
    target_user_id: req.params.id,
  });
  if (error) {
    if (error.message === "User not found")
      return res.status(404).json({ message: error.message });
    return res.status(500).json({ message: error.message });
  }
  res.json({ message: "User deleted" });
});

// GET /api/users/directory — lightweight list for chat/assignee dropdowns (any authed user)
router.get("/directory/all", async (req, res) => {
  const { data: branchUsers, error: accessError } = await supabase
    .from("user_branch_access")
    .select("user_id")
    .eq("branch_id", branchId(req));
  if (accessError)
    return res.status(500).json({ message: accessError.message });

  const userIds = (branchUsers || []).map((row) => row.user_id);
  if (!userIds.length) return res.json([]);

  const { data, error } = await supabase
    .from("users")
    .select(
      "id, full_name, email, role, department, avatar_url, status, last_seen",
    )
    .eq("status", "active")
    .in("id", userIds);
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

module.exports = router;
