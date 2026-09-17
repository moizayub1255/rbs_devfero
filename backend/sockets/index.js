const { verifyToken } = require("../utils/authUtils");
const supabase = require("../config/supabase");
const { notifyUser } = require("../utils/notify");
const { loadBranchAccess } = require("../utils/branchContext");

function initSockets(io) {
  // Auth handshake — client passes JWT as `auth.token`
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("Not authenticated"));
      const decoded = verifyToken(token);
      const { data: user } = await supabase
        .from("users")
        .select("status, session_version, default_branch_id")
        .eq("id", decoded.id)
        .single();
      if (!user || user.status === "inactive")
        return next(new Error("Session invalidated"));
      if ((decoded.session_version || 0) !== (user.session_version || 0)) {
        return next(new Error("Session invalidated"));
      }
      const branches = await loadBranchAccess(decoded.id);
      const selectedBranch =
        branches.find(
          (branch) => branch.id === socket.handshake.auth?.branchId,
        ) ||
        branches.find((branch) => branch.id === user.default_branch_id) ||
        branches[0];
      if (!selectedBranch) return next(new Error("Office access invalid"));
      socket.user = { ...decoded, branch_id: selectedBranch.id };
      next();
    } catch (err) {
      next(new Error("Invalid session"));
    }
  });

  io.on("connection", async (socket) => {
    const userId = socket.user.id;
    socket.join(`user:${userId}`);

    const canUseBranch = async (targetUserId) => {
      const { data } = await supabase
        .from("user_branch_access")
        .select("user_id")
        .eq("user_id", targetUserId)
        .eq("branch_id", socket.user.branch_id)
        .maybeSingle();
      return Boolean(data);
    };

    const getGroupAccess = async (groupId) => {
      if (!groupId) return null;
      const { data: group } = await supabase
        .from("chat_groups")
        .select("id, branch_id")
        .eq("id", groupId)
        .eq("branch_id", socket.user.branch_id)
        .maybeSingle();
      if (!group) return null;
      const { data: member } = await supabase
        .from("chat_group_members")
        .select("group_id")
        .eq("group_id", groupId)
        .eq("user_id", userId)
        .maybeSingle();
      return member ? group : null;
    };

    const sessionCheck = setInterval(async () => {
      const { data: user } = await supabase
        .from("users")
        .select("status, session_version")
        .eq("id", userId)
        .single();
      if (
        !user ||
        user.status === "inactive" ||
        (socket.user.session_version || 0) !== (user.session_version || 0)
      ) {
        clearInterval(sessionCheck);
        socket.disconnect(true);
      }
    }, 30000);
    socket.on("disconnect", () => clearInterval(sessionCheck));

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
      socket.join(`channel:${socket.user.branch_id}:${channelId}`),
    );
    socket.on("channel:leave", (channelId) =>
      socket.leave(`channel:${socket.user.branch_id}:${channelId}`),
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
              branch_id: socket.user.branch_id,
            },
          ])
          .select("*, sender:sender_id(id, full_name, avatar_url)")
          .single();

        if (error) return ack && ack({ error: error.message });
        io.to(`channel:${socket.user.branch_id}:${channelId}`).emit(
          "channel:message",
          data,
        );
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
          const recipients = [];
          for (const candidate of candidates || []) {
            if (
              (channel.departments.length === 0 ||
                ["admin", "manager"].includes(candidate.role) ||
                channel.departments.includes(candidate.department)) &&
              (await canUseBranch(candidate.id))
            ) {
              recipients.push(candidate);
            }
          }
          for (const r of recipients) {
            await notifyUser(io, r.id, {
              type: "channel_message",
              title: `New message in #${channel.name}`,
              message: `${me?.full_name || "Someone"}: ${content ? content.slice(0, 80) : "📎 sent an image"}`,
              related_id: channelId,
              branch_id: socket.user.branch_id,
            });
          }
        }
      },
    );

    socket.on("group:join", async (groupId) => {
      if (await getGroupAccess(groupId))
        socket.join(`group:${socket.user.branch_id}:${groupId}`);
    });
    socket.on("group:leave", (groupId) =>
      socket.leave(`group:${socket.user.branch_id}:${groupId}`),
    );

    socket.on(
      "group:message",
      async ({ groupId, content, imageUrl, fileUrl, fileName }, ack) => {
        if (!(await getGroupAccess(groupId)))
          return ack && ack({ error: "Group is outside the active office." });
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
              branch_id: socket.user.branch_id,
            },
          ])
          .select("*, sender:sender_id(id, full_name, avatar_url)")
          .single();
        if (error) return ack && ack({ error: error.message });
        io.to(`group:${socket.user.branch_id}:${groupId}`).emit(
          "group:message",
          data,
        );
        ack && ack({ data });

        const { data: members } = await supabase
          .from("chat_group_members")
          .select("user_id")
          .eq("group_id", groupId)
          .neq("user_id", userId);
        for (const m of members || []) {
          if (!(await canUseBranch(m.user_id))) continue;
          await notifyUser(io, m.user_id, {
            type: "group_message",
            title: "New group message",
            message: `${me?.full_name}: ${content ? content.slice(0, 80) : "📎 sent an attachment"}`,
            related_id: groupId,
            branch_id: socket.user.branch_id,
          });
        }
      },
    );

    socket.on("group:message:edit", async ({ messageId, content }) => {
      const group = await getGroupAccess(
        (
          await supabase
            .from("group_messages")
            .select("group_id")
            .eq("id", messageId)
            .eq("branch_id", socket.user.branch_id)
            .maybeSingle()
        ).data?.group_id,
      );
      if (!group) return;
      const { data } = await supabase
        .from("group_messages")
        .update({ content, edited: true })
        .eq("id", messageId)
        .eq("sender_id", userId)
        .eq("branch_id", socket.user.branch_id)
        .select()
        .single();
      if (data)
        io.to(`group:${socket.user.branch_id}:${data.group_id}`).emit(
          "group:message:updated",
          data,
        );
    });

    socket.on("group:message:delete", async ({ messageId }) => {
      const group = await getGroupAccess(
        (
          await supabase
            .from("group_messages")
            .select("group_id")
            .eq("id", messageId)
            .eq("branch_id", socket.user.branch_id)
            .maybeSingle()
        ).data?.group_id,
      );
      if (!group) return;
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
        .eq("branch_id", socket.user.branch_id)
        .select()
        .single();
      if (data)
        io.to(`group:${socket.user.branch_id}:${data.group_id}`).emit(
          "group:message:updated",
          data,
        );
    });

    // ---- Direct messages ----
    socket.on(
      "dm:send",
      async ({ receiverId, content, imageUrl, fileUrl, fileName }, ack) => {
        if (!(await canUseBranch(receiverId))) {
          return (
            ack && ack({ error: "That teammate is outside the active office." })
          );
        }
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
              branch_id: socket.user.branch_id,
            },
          ])
          .select()
          .single();
        if (error) return ack && ack({ error: error.message });

        // If receiver is online, mark all pending messages in this conversation as delivered
        const receiverSockets = await io
          .in(`user:${receiverId}`)
          .fetchSockets();
        if (receiverSockets.length > 0) {
          await supabase
            .from("direct_messages")
            .update({ status: "delivered" })
            .eq("sender_id", userId)
            .eq("receiver_id", receiverId)
            .eq("branch_id", socket.user.branch_id)
            .neq("status", "seen");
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
          branch_id: socket.user.branch_id,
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
        .eq("branch_id", socket.user.branch_id)
        .neq("status", "seen");
      io.to(`user:${otherUserId}`).emit("dm:seen", { by: userId });
    });

    // ---- Calls (WebRTC via embedded Jitsi) ----
    const saveCallEvent = async ({
      targetUserId,
      callType,
      eventType,
      callSessionId,
    }) => {
      if (callSessionId) {
        const { data: existingRows, error: lookupError } = await supabase
          .from("direct_messages")
          .select("id")
          .eq("call_session_id", callSessionId)
          .eq("call_event", eventType)
          .limit(1);

        if (!lookupError && (existingRows || []).length > 0) {
          return { data: null, error: null, skipped: true };
        }
      }

      const { data, error } = await supabase
        .from("direct_messages")
        .insert([
          {
            sender_id: userId,
            receiver_id: targetUserId,
            content: null,
            call_event: eventType,
            call_type: callType || null,
            call_session_id: callSessionId || null,
            status: "seen",
            branch_id: socket.user.branch_id,
          },
        ])
        .select()
        .single();

      if (!error && data) {
        io.to(`user:${targetUserId}`).emit("dm:message", data);
        io.to(`user:${userId}`).emit("dm:message", data);
      }

      return { data, error, skipped: false };
    };

    socket.on("call:invite", async ({ targetUserId, roomName, callType }) => {
      if (!(await canUseBranch(targetUserId))) return;
      await saveCallEvent({
        targetUserId,
        callType,
        eventType: "started",
        callSessionId: roomName,
      });
      io.to(`user:${targetUserId}`).emit("call:incoming", {
        roomName,
        callType,
        from: { id: userId, name: me?.full_name || "Someone" },
      });

      await notifyUser(io, targetUserId, {
        type: "call",
        title: `Incoming ${callType || "call"} from ${me?.full_name || "Someone"}`,
        message: "Tap to open the chat and answer the call.",
        related_id: userId,
        branch_id: socket.user.branch_id,
      });
    });

    socket.on("call:accept", ({ callerId, roomName }) => {
      io.to(`user:${callerId}`).emit("call:accepted", { roomName, by: userId });
    });

    socket.on("call:decline", async ({ callerId, roomName }) => {
      const payload = { roomName, by: userId };
      io.to(`user:${callerId}`).emit("call:declined", payload);
      io.to(`user:${callerId}`).emit("call:missed", payload);

      await saveCallEvent({
        targetUserId: callerId,
        callType: "video",
        eventType: "missed",
        callSessionId: roomName,
      });

      await notifyUser(io, callerId, {
        type: "call",
        title: `Missed call from ${me?.full_name || "Someone"}`,
        message: "The call was not answered.",
        related_id: userId,
        branch_id: socket.user.branch_id,
      });
    });

    socket.on("call:end", async ({ otherUserId, roomName }) => {
      if (otherUserId) {
        const payload = { roomName, by: userId };
        io.to(`user:${otherUserId}`).emit("call:ended", payload);
        io.to(`user:${userId}`).emit("call:ended", payload);

        await saveCallEvent({
          targetUserId: otherUserId,
          callType: "video",
          eventType: "ended",
          callSessionId: roomName,
        });

        await notifyUser(io, otherUserId, {
          type: "call",
          title: `Call ended with ${me?.full_name || "a teammate"}`,
          message: "The call has ended.",
          related_id: userId,
          branch_id: socket.user.branch_id,
        });
      }
    });

    socket.on("group:call:start", async ({ groupId, roomName, callType }) => {
      if (!(await getGroupAccess(groupId))) return;
      const { data: members } = await supabase
        .from("chat_group_members")
        .select("user_id")
        .eq("group_id", groupId)
        .neq("user_id", userId);
      for (const m of members || []) {
        if (!(await canUseBranch(m.user_id))) continue;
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
        .eq("branch_id", socket.user.branch_id)
        .select()
        .single();
      if (data)
        io.to(`channel:${socket.user.branch_id}:${data.channel_id}`).emit(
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
        .eq("branch_id", socket.user.branch_id)
        .select()
        .single();
      if (data)
        io.to(`channel:${socket.user.branch_id}:${data.channel_id}`).emit(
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
          .eq("branch_id", socket.user.branch_id)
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
        .eq("branch_id", socket.user.branch_id)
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
