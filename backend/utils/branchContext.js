const supabase = require("../config/supabase");

const EMPTY_ID = "00000000-0000-0000-0000-000000000000";

async function loadBranchAccess(userId) {
  const { data, error } = await supabase
    .from("user_branch_access")
    .select("branch_id, branches(id, name, code, status)")
    .eq("user_id", userId);
  if (error) throw error;
  return (data || [])
    .map((row) => row.branches)
    .filter((branch) => branch?.status === "active");
}

async function attachBranchContext(req, res, next) {
  try {
    const branches = await loadBranchAccess(req.user.id);
    if (!branches.length) {
      return res
        .status(403)
        .json({ message: "Your account is not assigned to an office." });
    }

    const requested = req.headers["x-branch-id"];
    const isAdmin = req.user.role === "admin";
    const selected =
      isAdmin && requested
        ? branches.find((branch) => branch.id === requested)
        : branches.find((branch) => branch.id === req.user.default_branch_id) ||
          branches[0];

    if (!selected) {
      return res
        .status(403)
        .json({ message: "You do not have access to the selected office." });
    }

    req.branches = branches;
    req.branch = selected;
    req.branchId = selected.id;
    req.isGlobalAdmin = isAdmin;
    next();
  } catch (error) {
    next(error);
  }
}

function branchId(req) {
  return req.branchId || EMPTY_ID;
}

function applyBranch(query, req, column = "branch_id") {
  return query.eq(column, branchId(req));
}

function branchPayload(req, payload = {}) {
  const next = { ...payload, branch_id: branchId(req) };
  delete next.branchId;
  return next;
}

module.exports = {
  EMPTY_ID,
  loadBranchAccess,
  attachBranchContext,
  applyBranch,
  branchPayload,
  branchId,
};
