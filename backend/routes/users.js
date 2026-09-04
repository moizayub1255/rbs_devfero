const router = require("express").Router();
const supabase = require("../config/supabase");
const { requireAuth, requireRole } = require("../middleware/auth");
const { hashPassword, sanitizeUser } = require("../utils/authUtils");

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

router.use(requireAuth);

// GET /api/users  (list + search) — admin/manager only
router.get("/", requireRole("admin", "manager"), async (req, res) => {
  const { search } = req.query;
  let query = supabase
    .from("users")
    .select("*")
    .order("created_at", { ascending: false });
  if (search)
    query = query.or(`full_name.ilike.%${search}%,email.ilike.%${search}%`);
  const { data, error } = await query;
  if (error) return res.status(500).json({ message: error.message });
  res.json(data.map(sanitizeUser));
});

// POST /api/users — create a new login
router.post("/", requireRole("admin", "manager"), async (req, res) => {
  try {
    const { full_name, email, password, role, department } = req.body;
    if (!full_name || !email || !password) {
      return res
        .status(400)
        .json({ message: "Full name, email and password are required" });
    }
    const password_hash = await hashPassword(password);
    const { data, error } = await supabase
      .from("users")
      .insert([
        {
          full_name,
          email: email.trim().toLowerCase(),
          password_hash,
          role: role || "employee",
          department: department || "General",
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
    res.status(201).json(sanitizeUser(data));
  } catch (err) {
    res.status(500).json({ message: "Failed to create login" });
  }
});

// PUT /api/users/:id — edit name/email/password/role/department
router.put("/:id", requireRole("admin", "manager"), async (req, res) => {
  const { full_name, email, password, role, department } = req.body;
  const updates = {};
  if (full_name) updates.full_name = full_name;
  if (email) updates.email = email.trim().toLowerCase();
  if (role) updates.role = role;
  if (department) updates.department = department;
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
  res.json(sanitizeUser(data));
});

// PATCH /api/users/:id/permissions
router.patch(
  "/:id/permissions",
  requireRole("admin", "manager"),
  async (req, res) => {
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
    const { status } = req.body; // 'active' | 'inactive'
    if (!["active", "inactive"].includes(status))
      return res.status(400).json({ message: "Invalid status" });
    const updates = { status };
    if (status === "inactive") {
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
  const { data, error } = await supabase
    .from("users")
    .select(
      "id, full_name, email, role, department, avatar_url, status, last_seen",
    )
    .eq("status", "active");
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

module.exports = router;
