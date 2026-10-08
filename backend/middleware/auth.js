const { verifyToken } = require("../utils/authUtils");
const supabase = require("../config/supabase");
const { attachBranchContext } = require("../utils/branchContext");

// Verifies the JWT and attaches the CURRENT user record from the DB
// (not just the token payload) so a disabled/deleted account is
// blocked immediately, even with a still-valid token.
const requireAuth = async (req, res, next) => {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: "Not authenticated" });

    const decoded = verifyToken(token);

    const { data: user, error } = await supabase
      .from("users")
      .select("*")
      .eq("id", decoded.id)
      .single();

    if (error || !user)
      return res.status(401).json({ message: "Account not found" });
    if (user.status === "inactive" || user.status === "terminated") {
      return res.status(403).json({
        message:
          user.status === "terminated"
            ? "Your account has been terminated. Contact your admin."
            : "Your account has been disabled. Contact your admin.",
      });
    }
    if ((decoded.session_version || 0) !== (user.session_version || 0)) {
      return res
        .status(401)
        .json({ message: "Session invalidated. Please log in again." });
    }

    req.user = user;
    attachBranchContext(req, res, next);
  } catch (err) {
    return res.status(401).json({ message: "Invalid or expired session" });
  }
};

// Restrict to specific roles, e.g. requireRole('admin','manager')
const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res
        .status(403)
        .json({ message: "You do not have access to this action" });
    }
    next();
  };

// Restrict by permission key in users.permissions jsonb
const requirePermission = (key) => (req, res, next) => {
  if (req.user.role === "admin" || req.user.role === "manager") return next();
  const perms = req.user.permissions || {};
  if (!perms[key]) {
    return res
      .status(403)
      .json({ message: "You do not have permission to access this feature" });
  }
  next();
};

module.exports = { requireAuth, requireRole, requirePermission };
