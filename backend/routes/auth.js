const router = require("express").Router();
const supabase = require("../config/supabase");
const {
  signToken,
  comparePassword,
  sanitizeUser,
} = require("../utils/authUtils");
const { requireAuth } = require("../middleware/auth");
const { loadBranchAccess } = require("../utils/branchContext");

async function presentUser(user) {
  const branches = await loadBranchAccess(user.id);
  return { ...sanitizeUser(user), branches };
}

// POST /api/auth/login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res
        .status(400)
        .json({ message: "Email and password are required" });

    const { data: user, error } = await supabase
      .from("users")
      .select("*")
      .ilike("email", email.trim().toLowerCase())
      .single();

    if (error || !user)
      return res.status(401).json({ message: "Invalid email or password" });

    if (user.status === "inactive" || user.status === "terminated") {
      return res.status(403).json({
        message:
          user.status === "terminated"
            ? "Account terminated. Contact your admin."
            : "Account disabled. Contact your admin.",
      });
    }

    const match = await comparePassword(password, user.password_hash);
    if (!match)
      return res.status(401).json({ message: "Invalid email or password" });

    const presentedUser = await presentUser(user);
    if (!presentedUser.branches.length) {
      return res
        .status(403)
        .json({ message: "Your account is not assigned to an active office." });
    }

    await supabase
      .from("users")
      .update({ last_seen: new Date().toISOString() })
      .eq("id", user.id);

    const token = signToken(user);
    res.json({ token, user: presentedUser });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error during login" });
  }
});

// GET /api/auth/me
router.get("/me", requireAuth, (req, res) => {
  res.json({ user: { ...sanitizeUser(req.user), branches: req.branches } });
});

module.exports = router;
