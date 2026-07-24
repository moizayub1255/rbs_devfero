const supabase = require('../config/supabase');

// Creates a notification row and pushes it in real-time over socket.io
// if the recipient is currently connected.
const notifyUser = async (io, userId, { type, title, message, related_id = null }) => {
  const { data, error } = await supabase
    .from('notifications')
    .insert([{ user_id: userId, type, title, message, related_id }])
    .select()
    .single();

  if (!error && io) {
    io.to(`user:${userId}`).emit('notification:new', data);
  }
  return data;
};

module.exports = { notifyUser };
