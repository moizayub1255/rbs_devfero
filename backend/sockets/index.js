const { verifyToken } = require("../utils/authUtils");
const supabase = require("../config/supabase");
const { notifyUser } = require("../utils/notify");

function initSockets(io) {
  // Auth handshake — client passes JWT as `auth.token`
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("Not authenticated"));
      const decoded = verifyToken(token);
      socket.user = decoded; // { id, role, email }
      next();
    } catch (err) {
      next(new Error("Invalid session"));
    }
  });

  io.on("connection", async (socket) => {
    const userId = socket.user.id;
    socket.join(`user:${userId}`);

    const { data: me } = await supabase
      .from("users")
      .select("full_name")
      .eq("id", userId)
      .single();

    await supabase
      .from("users")
      .update({ last_seen: new Date().toISOString() })
      .eq("id", userId);
    io.emit("presence:update", { userId, online: true });

    // ---- Team chat channels ----
    socket.on("channel:join", (channelId) =>
      socket.join(`channel:${channelId}`),
    );
    socket.on("channel:leave", (channelId) =>
      socket.leave(`channel:${channelId}`),
    );

    socket.on(
      "channel:message",
      async ({ channelId, content, imageUrl, fileUrl, fileName }, ack) => {
        const { data, error } = await supabase
          .from("channel_messages")
          .insert([
            {
              channel_id: channelId,
              sender_id: userId,
              content: content || null,
              image_url: imageUrl || null,
              file_url: fileUrl || null,
              file_name: fileName || null,
            },
          ])
          .select("*, sender:sender_id(id, full_name, avatar_url)")
          .single();

        if (error) return ack && ack({ error: error.message });
        io.to(`channel:${channelId}`).emit("channel:message", data);
        ack && ack({ data });

        // Notify everyone who can see this channel (except the sender)
        const { data: channel } = await supabase
          .from("chat_channels")
          .select("*")
          .eq("id", channelId)
          .single();
        if (channel) {
          let recipientsQuery = supabase
            .from("users")
            .select("id, department, role")
            .neq("id", userId)
            .eq("status", "active");
          const { data: candidates } = await recipientsQuery;
          const recipients = (candidates || []).filter(
            (u) =>
              channel.departments.length === 0 ||
              ["admin", "manager"].includes(u.role) ||
              channel.departments.includes(u.department),
          );
          for (const r of recipients) {
            await notifyUser(io, r.id, {
              type: "channel_message",
              title: `New message in #${channel.name}`,
              message: `${me?.full_name || "Someone"}: ${content ? content.slice(0, 80) : "📎 sent an image"}`,
              related_id: channelId,
            });
          }
        }
      },
    );

    socket.on("group:join", (groupId) => socket.join(`group:${groupId}`));
    socket.on("group:leave", (groupId) => socket.leave(`group:${groupId}`));

    socket.on(
      "group:message",
      async ({ groupId, content, imageUrl, fileUrl, fileName }, ack) => {
        const { data, error } = await supabase
          .from("group_messages")
          .insert([
            {
              group_id: groupId,
              sender_id: userId,
              content: content || null,
              image_url: imageUrl || null,
              file_url: fileUrl || null,
              file_name: fileName || null,
            },
          ])
          .select("*, sender:sender_id(id, full_name, avatar_url)")
          .single();
        if (error) return ack && ack({ error: error.message });
        io.to(`group:${groupId}`).emit("group:message", data);
        ack && ack({ data });

        const { data: members } = await supabase
          .from("chat_group_members")
          .select("user_id")
          .eq("group_id", groupId)
          .neq("user_id", userId);
        for (const m of members || []) {
          await notifyUser(io, m.user_id, {
            type: "group_message",
            title: "New group message",
            message: `${me?.full_name}: ${content ? content.slice(0, 80) : "📎 sent an attachment"}`,
            related_id: groupId,
          });
        }
      },
    );

    socket.on("group:message:edit", async ({ messageId, content }) => {
      const { data } = await supabase
        .from("group_messages")
        .update({ content, edited: true })
        .eq("id", messageId)
        .eq("sender_id", userId)
        .select()
        .single();
      if (data)
        io.to(`group:${data.group_id}`).emit("group:message:updated", data);
    });

    socket.on("group:message:delete", async ({ messageId }) => {
      const { data } = await supabase
        .from("group_messages")
        .update({
          deleted: true,
          content: null,
          image_url: null,
          file_url: null,
          file_name: null,
        })
        .eq("id", messageId)
        .eq("sender_id", userId)
        .select()
        .single();
      if (data)
        io.to(`group:${data.group_id}`).emit("group:message:updated", data);
    });

    // ---- Direct messages ----
    socket.on(
      "dm:send",
      async ({ receiverId, content, imageUrl, fileUrl, fileName }, ack) => {
        const { data, error } = await supabase
          .from("direct_messages")
          .insert([
            {
              sender_id: userId,
              receiver_id: receiverId,
              content: content || null,
              image_url: imageUrl || null,
              file_url: fileUrl || null,
              file_name: fileName || null,
              status: "sent",
            },
          ])
          .select()
          .single();
        if (error) return ack && ack({ error: error.message });

        // If receiver is online, mark delivered immediately
        const receiverSockets = await io
          .in(`user:${receiverId}`)
          .fetchSockets();
        if (receiverSockets.length > 0) {
          await supabase
            .from("direct_messages")
            .update({ status: "delivered" })
            .eq("id", data.id);
          data.status = "delivered";
        }

        io.to(`user:${receiverId}`).emit("dm:message", data);
        ack && ack({ data });

        // Real notification for the receiver — shows in the bell + plays sound
        await notifyUser(io, receiverId, {
          type: "dm",
          title: `New message from ${me?.full_name || "a teammate"}`,
          message: content ? content.slice(0, 80) : "📎 sent an image",
          related_id: userId,
        });
      },
    );

    socket.on("dm:typing", ({ receiverId, typing }) => {
      io.to(`user:${receiverId}`).emit("dm:typing", { userId, typing });
    });

    socket.on("dm:seen", async ({ otherUserId }) => {
      await supabase
        .from("direct_messages")
        .update({ status: "seen" })
        .eq("sender_id", otherUserId)
        .eq("receiver_id", userId)
        .neq("status", "seen");
      io.to(`user:${otherUserId}`).emit("dm:seen", { by: userId });
    });

    // ---- Calls (WebRTC via embedded Jitsi) ----
    socket.on("call:invite", ({ targetUserId, roomName, callType }) => {
      io.to(`user:${targetUserId}`).emit("call:incoming", {
        roomName,
        callType,
        from: { id: userId, name: me?.full_name || "Someone" },
      });
    });

    socket.on("call:accept", ({ callerId, roomName }) => {
      io.to(`user:${callerId}`).emit("call:accepted", { roomName, by: userId });
    });

    socket.on("call:decline", ({ callerId, roomName }) => {
      io.to(`user:${callerId}`).emit("call:declined", { roomName, by: userId });
    });

    socket.on("call:end", ({ otherUserId, roomName }) => {
      if (otherUserId)
        io.to(`user:${otherUserId}`).emit("call:ended", {
          roomName,
          by: userId,
        });
    });

    socket.on("group:call:start", async ({ groupId, roomName, callType }) => {
      const { data: members } = await supabase
        .from("chat_group_members")
        .select("user_id")
        .eq("group_id", groupId)
        .neq("user_id", userId);
      for (const m of members || []) {
        io.to(`user:${m.user_id}`).emit("group:call:started", {
          groupId,
          roomName,
          callType,
          from: { id: userId, name: me?.full_name || "Someone" },
        });
      }
    });

    socket.on("channel:message:edit", async ({ messageId, content }) => {
      const { data } = await supabase
        .from("channel_messages")
        .update({ content, edited: true })
        .eq("id", messageId)
        .eq("sender_id", userId)
        .select()
        .single();
      if (data)
        io.to(`channel:${data.channel_id}`).emit(
          "channel:message:updated",
          data,
        );
    });

    socket.on("channel:message:delete", async ({ messageId }) => {
      const { data } = await supabase
        .from("channel_messages")
        .update({
          deleted: true,
          content: null,
          image_url: null,
          file_url: null,
          file_name: null,
        })
        .eq("id", messageId)
        .eq("sender_id", userId)
        .select()
        .single();
      if (data)
        io.to(`channel:${data.channel_id}`).emit(
          "channel:message:updated",
          data,
        );
    });

    socket.on(
      "dm:message:edit",
      async ({ messageId, content, otherUserId }) => {
        const { data } = await supabase
          .from("direct_messages")
          .update({ content, edited: true })
          .eq("id", messageId)
          .eq("sender_id", userId)
          .select()
          .single();
        if (data) {
          io.to(`user:${otherUserId}`).emit("dm:message:updated", data);
          io.to(`user:${userId}`).emit("dm:message:updated", data);
        }
      },
    );

    socket.on("dm:message:delete", async ({ messageId, otherUserId }) => {
      const { data } = await supabase
        .from("direct_messages")
        .update({
          deleted: true,
          content: null,
          image_url: null,
          file_url: null,
          file_name: null,
        })
        .eq("id", messageId)
        .eq("sender_id", userId)
        .select()
        .single();
      if (data) {
        io.to(`user:${otherUserId}`).emit("dm:message:updated", data);
        io.to(`user:${userId}`).emit("dm:message:updated", data);
      }
    });

    socket.on("disconnect", async () => {
      const remaining = await io.in(`user:${userId}`).fetchSockets();
      if (remaining.length === 0) {
        await supabase
          .from("users")
          .update({ last_seen: new Date().toISOString() })
          .eq("id", userId);
        io.emit("presence:update", { userId, online: false });
      }
    });
  });
}

module.exports = initSockets;
