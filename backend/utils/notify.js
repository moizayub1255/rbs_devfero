const supabase = require("../config/supabase");

// Creates a notification row and pushes it in real-time over socket.io
// if the recipient is currently connected.
const notifyUser = async (
  io,
  userId,
  { type, title, message, related_id = null, branch_id = null },
) => {
  let targetBranch = branch_id;
  if (!targetBranch) {
    const { data: recipient } = await supabase
      .from("users")
      .select("default_branch_id")
      .eq("id", userId)
      .maybeSingle();
    targetBranch = recipient?.default_branch_id || null;
  }
  const { data, error } = await supabase
    .from("notifications")
    .insert([
      {
        user_id: userId,
        type,
        title,
        message,
        related_id,
        branch_id: targetBranch,
      },
    ])
    .select()
    .single();

  if (!error && io) {
    io.to(`user:${userId}`).emit("notification:new", data);
  }
  return data;
};

module.exports = { notifyUser };
