const router = require("express").Router();
const supabase = require("../config/supabase");
const { requireAuth, requirePermission } = require("../middleware/auth");
const {
  applyBranch,
  branchPayload,
  branchId,
} = require("../utils/branchContext");

router.use(requireAuth, requirePermission("team_chat"));

async function getGroupAccess(req, groupId) {
  const { data: group, error: groupError } = await supabase
    .from("chat_groups")
    .select("*")
    .eq("id", groupId)
    .eq("branch_id", branchId(req))
    .maybeSingle();
  if (groupError || !group) return { group: null, member: false };

  const { data: member, error: memberError } = await supabase
    .from("chat_group_members")
    .select("group_id")
    .eq("group_id", groupId)
    .eq("user_id", req.user.id)
    .maybeSingle();
  return { group, member: !memberError && Boolean(member) };
}

// GET /api/chat/channels — only channels visible to this user's department/role
router.get("/channels", async (req, res) => {
  const { data, error } = await supabase
    .from("chat_channels")
    .select("*")
    .order("name");
  if (error) return res.status(500).json({ message: error.message });

  const isAdmin = ["admin", "manager"].includes(req.user.role);
  const allowedOverride = req.user.permissions?.allowed_channels;

  const visible = data.filter((c) => {
    if (isAdmin) return true;
    if (Array.isArray(allowedOverride) && allowedOverride.length > 0)
      return allowedOverride.includes(c.key);
    return (
      c.departments.length === 0 || c.departments.includes(req.user.department)
    );
  });
  res.json(visible);
});

// GET /api/chat/channels/:id/messages
router.get("/channels/:id/messages", async (req, res) => {
  const { data, error } = await applyBranch(
    supabase
      .from("channel_messages")
      .select("*, sender:sender_id(id, full_name, avatar_url)")
      .eq("channel_id", req.params.id)
      .order("created_at", { ascending: true })
      .limit(200),
    req,
  );
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

// GET /api/chat/dm/:userId — conversation history with another user
router.get("/dm/:userId", async (req, res) => {
  const other = req.params.userId;
  const { data, error } = await applyBranch(
    supabase
      .from("direct_messages")
      .select("*")
      .or(
        `and(sender_id.eq.${req.user.id},receiver_id.eq.${other}),and(sender_id.eq.${other},receiver_id.eq.${req.user.id})`,
      )
      .order("created_at", { ascending: true })
      .limit(300),
    req,
  );
  if (error) return res.status(500).json({ message: error.message });

  // Mark incoming messages as seen
  await applyBranch(
    supabase
      .from("direct_messages")
      .update({ status: "seen" })
      .eq("sender_id", other)
      .eq("receiver_id", req.user.id)
      .neq("status", "seen"),
    req,
  );

  res.json(data);
});

// GET /api/chat/conversations — list of users the current user has DM'd, with last message
router.get("/conversations", async (req, res) => {
  const { data, error } = await applyBranch(
    supabase
      .from("direct_messages")
      .select("*")
      .or(`sender_id.eq.${req.user.id},receiver_id.eq.${req.user.id}`)
      .order("created_at", { ascending: false }),
    req,
  );
  if (error) return res.status(500).json({ message: error.message });

  const map = new Map();
  data.forEach((m) => {
    const otherId = m.sender_id === req.user.id ? m.receiver_id : m.sender_id;
    if (!map.has(otherId)) map.set(otherId, m);
  });
  res.json(
    [...map.entries()].map(([userId, lastMessage]) => ({
      userId,
      lastMessage,
    })),
  );
});

// GET /api/chat/groups — groups I'm a member of
router.get("/groups", async (req, res) => {
  const { data, error } = await applyBranch(
    supabase
      .from("chat_group_members")
      .select("chat_groups(id, name, created_by, created_at, branch_id)")
      .eq("user_id", req.user.id),
    req,
    "chat_groups.branch_id",
  );
  if (error) return res.status(500).json({ message: error.message });
  res.json((data || []).map((r) => r.chat_groups).filter(Boolean));
});

// POST /api/chat/groups — Management dept (or admin/manager) only
router.post("/groups", async (req, res) => {
  const isManagement =
    req.user.department === "Management" ||
    ["admin", "manager"].includes(req.user.role);
  if (!isManagement)
    return res
      .status(403)
      .json({ message: "Only Management can create groups" });

  const { name, member_ids = [] } = req.body;
  const uniqueMemberIds = [...new Set([...member_ids, req.user.id])];
  const { data: branchMembers, error: branchMembersError } = await supabase
    .from("user_branch_access")
    .select("user_id")
    .eq("branch_id", branchId(req))
    .in("user_id", uniqueMemberIds);
  if (branchMembersError)
    return res.status(500).json({ message: branchMembersError.message });
  if ((branchMembers || []).length !== uniqueMemberIds.length)
    return res
      .status(400)
      .json({ message: "All group members must belong to the active office." });

  const { data: group, error } = await supabase
    .from("chat_groups")
    .insert([branchPayload(req, { name, created_by: req.user.id })])
    .select()
    .single();
  if (error) return res.status(500).json({ message: error.message });

  const members = uniqueMemberIds.map((user_id) => ({
    group_id: group.id,
    user_id,
  }));
  await supabase.from("chat_group_members").insert(members);

  res.status(201).json(group);
});

// GET /api/chat/groups/:id/messages
router.get("/groups/:id/messages", async (req, res) => {
  const { group, member } = await getGroupAccess(req, req.params.id);
  if (!group || !member)
    return res.status(404).json({ message: "Group not found" });
  const { data, error } = await applyBranch(
    supabase
      .from("group_messages")
      .select("*, sender:sender_id(id, full_name, avatar_url)")
      .eq("group_id", req.params.id)
      .order("created_at", { ascending: true })
      .limit(200),
    req,
  );
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

// GET /api/chat/unread — counts for channels, groups, and DMs
router.get("/unread", async (req, res) => {
  const isAdmin = ["admin", "manager"].includes(req.user.role);
  const allowedOverride = req.user.permissions?.allowed_channels;

  const { data: allChannels } = await supabase
    .from("chat_channels")
    .select("*");
  const visibleChannels = (allChannels || []).filter((c) => {
    if (isAdmin) return true;
    if (Array.isArray(allowedOverride) && allowedOverride.length > 0)
      return allowedOverride.includes(c.key);
    return (
      c.departments.length === 0 || c.departments.includes(req.user.department)
    );
  });

  const { data: reads } = await supabase
    .from("channel_reads")
    .select("channel_id, last_read_at")
    .eq("user_id", req.user.id);
  const readMap = Object.fromEntries(
    (reads || []).map((r) => [r.channel_id, r.last_read_at]),
  );

  const channelCounts = {};
  for (const c of visibleChannels) {
    const since = readMap[c.id] || "1970-01-01";
    const { count } = await applyBranch(
      supabase
        .from("channel_messages")
        .select("*", { count: "exact", head: true })
        .eq("channel_id", c.id)
        .gt("created_at", since)
        .neq("sender_id", req.user.id),
      req,
    );
    channelCounts[c.id] = count || 0;
  }

  const { data: myGroups } = await supabase
    .from("chat_group_members")
    .select("group_id, chat_groups!inner(branch_id)")
    .eq("user_id", req.user.id);
  const branchGroupIds = (myGroups || [])
    .filter((row) => row.chat_groups?.branch_id === branchId(req))
    .map((row) => row.group_id);
  const { data: groupReads } = await supabase
    .from("group_reads")
    .select("group_id, last_read_at")
    .eq("user_id", req.user.id);
  const groupReadMap = Object.fromEntries(
    (groupReads || []).map((r) => [r.group_id, r.last_read_at]),
  );

  const groupCounts = {};
  for (const groupId of branchGroupIds) {
    const since = groupReadMap[groupId] || "1970-01-01";
    const { count } = await applyBranch(
      supabase
        .from("group_messages")
        .select("*", { count: "exact", head: true })
        .eq("group_id", groupId)
        .gt("created_at", since)
        .neq("sender_id", req.user.id),
      req,
    );
    groupCounts[groupId] = count || 0;
  }

  const { data: unreadDms } = await applyBranch(
    supabase
      .from("direct_messages")
      .select("sender_id")
      .eq("receiver_id", req.user.id)
      .neq("status", "seen"),
    req,
  );
  const dmCounts = {};
  (unreadDms || []).forEach((m) => {
    dmCounts[m.sender_id] = (dmCounts[m.sender_id] || 0) + 1;
  });

  res.json({ channels: channelCounts, groups: groupCounts, dms: dmCounts });
});

// POST /api/chat/channels/:id/read
router.post("/channels/:id/read", async (req, res) => {
  await supabase.from("channel_reads").upsert(
    [
      {
        user_id: req.user.id,
        channel_id: req.params.id,
        last_read_at: new Date().toISOString(),
      },
    ],
    { onConflict: "user_id,channel_id" },
  );
  res.json({ message: "ok" });
});

// POST /api/chat/groups/:id/read
router.post("/groups/:id/read", async (req, res) => {
  const { group, member } = await getGroupAccess(req, req.params.id);
  if (!group || !member)
    return res.status(404).json({ message: "Group not found" });
  await supabase.from("group_reads").upsert(
    [
      {
        user_id: req.user.id,
        group_id: req.params.id,
        last_read_at: new Date().toISOString(),
      },
    ],
    { onConflict: "user_id,group_id" },
  );
  res.json({ message: "ok" });
});

module.exports = router;
