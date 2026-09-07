const router = require("express").Router();
const supabase = require("../config/supabase");
const { requireAuth } = require("../middleware/auth");
const { applyBranch } = require("../utils/branchContext");

router.use(requireAuth);

// GET /api/notifications
router.get("/", async (req, res) => {
  const { data, error } = await applyBranch(
    supabase
      .from("notifications")
      .select("*")
      .eq("user_id", req.user.id)
      .order("created_at", { ascending: false })
      .limit(50),
    req,
  );
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

// PATCH /api/notifications/:id/read
router.patch("/:id/read", async (req, res) => {
  const { data, error } = await applyBranch(
    supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", req.params.id)
      .eq("user_id", req.user.id)
      .select(),
    req,
  ).single();
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

// PATCH /api/notifications/read-all
router.patch("/read-all", async (req, res) => {
  const { error } = await applyBranch(
    supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", req.user.id)
      .eq("is_read", false),
    req,
  );
  if (error) return res.status(500).json({ message: error.message });
  res.json({ message: "All notifications marked as read" });
});

module.exports = router;
