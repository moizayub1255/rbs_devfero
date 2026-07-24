const { verifyToken } = require('../utils/authUtils');
const supabase = require('../config/supabase');

function initSockets(io) {
  // Auth handshake — client passes JWT as `auth.token`
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Not authenticated'));
      const decoded = verifyToken(token);
      socket.user = decoded; // { id, role, email }
      next();
    } catch (err) {
      next(new Error('Invalid session'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.user.id;
    socket.join(`user:${userId}`);

    await supabase.from('users').update({ last_seen: new Date().toISOString() }).eq('id', userId);
    io.emit('presence:update', { userId, online: true });

    // ---- Team chat channels ----
    socket.on('channel:join', (channelId) => socket.join(`channel:${channelId}`));
    socket.on('channel:leave', (channelId) => socket.leave(`channel:${channelId}`));

    socket.on('channel:message', async ({ channelId, content, imageUrl }, ack) => {
      const { data, error } = await supabase
        .from('channel_messages')
        .insert([{ channel_id: channelId, sender_id: userId, content: content || null, image_url: imageUrl || null }])
        .select('*, sender:sender_id(id, full_name, avatar_url)')
        .single();

      if (error) return ack && ack({ error: error.message });
      io.to(`channel:${channelId}`).emit('channel:message', data);
      ack && ack({ data });
    });

    // ---- Direct messages ----
    socket.on('dm:send', async ({ receiverId, content, imageUrl }, ack) => {
      const { data, error } = await supabase
        .from('direct_messages')
        .insert([{ sender_id: userId, receiver_id: receiverId, content: content || null, image_url: imageUrl || null, status: 'sent' }])
        .select()
        .single();
      if (error) return ack && ack({ error: error.message });

      // If receiver is online, mark delivered immediately
      const receiverSockets = await io.in(`user:${receiverId}`).fetchSockets();
      if (receiverSockets.length > 0) {
        await supabase.from('direct_messages').update({ status: 'delivered' }).eq('id', data.id);
        data.status = 'delivered';
      }

      io.to(`user:${receiverId}`).emit('dm:message', data);
      ack && ack({ data });
    });

    socket.on('dm:typing', ({ receiverId, typing }) => {
      io.to(`user:${receiverId}`).emit('dm:typing', { userId, typing });
    });

    socket.on('dm:seen', async ({ otherUserId }) => {
      await supabase
        .from('direct_messages')
        .update({ status: 'seen' })
        .eq('sender_id', otherUserId)
        .eq('receiver_id', userId)
        .neq('status', 'seen');
      io.to(`user:${otherUserId}`).emit('dm:seen', { by: userId });
    });

    socket.on('disconnect', async () => {
      const remaining = await io.in(`user:${userId}`).fetchSockets();
      if (remaining.length === 0) {
        await supabase.from('users').update({ last_seen: new Date().toISOString() }).eq('id', userId);
        io.emit('presence:update', { userId, online: false });
      }
    });
  });
}

module.exports = initSockets;
