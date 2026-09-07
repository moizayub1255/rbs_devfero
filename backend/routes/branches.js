const router = require("express").Router();
const supabase = require("../config/supabase");
const { requireAuth } = require("../middleware/auth");

router.get("/", requireAuth, async (req, res) => {
  if (req.user.role !== "admin") {
    return res
      .status(403)
      .json({ message: "Only the owner admin can view office options." });
  }
  res.json(req.branches);
});

router.get("/users/:userId", requireAuth, async (req, res) => {
  if (req.user.role !== "admin")
    return res
      .status(403)
      .json({ message: "Only the owner admin can manage office access." });
  const { data, error } = await supabase
    .from("user_branch_access")
    .select("branch_id, branches(id, name, code, status)")
    .eq("user_id", req.params.userId);
  if (error) return res.status(500).json({ message: error.message });
  res.json((data || []).map((row) => row.branches).filter(Boolean));
});

module.exports = router;
