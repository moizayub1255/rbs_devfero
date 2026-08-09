import { useEffect, useRef, useState, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Send,
  Image as ImageIcon,
  Check,
  CheckCheck,
  Hash,
  Circle,
  FileText,
  Pencil,
  Trash2,
  X as XIcon,
} from "lucide-react";
import { format } from "date-fns";
import { chatApi, usersApi, uploadApi } from "../services/endpoints";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";

export default function TeamChat() {
  const { user } = useAuth();
  const { socket, onlineUsers } = useSocket();
  const [searchParams, setSearchParams] = useSearchParams();

  const [channels, setChannels] = useState([]);
  const [directory, setDirectory] = useState([]);
  const [activeType, setActiveType] = useState("channel"); // 'channel' | 'dm'
  const [activeId, setActiveId] = useState(null); // channelId or userId
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [typingUser, setTypingUser] = useState(null);
  const [editingMsg, setEditingMsg] = useState(null);
  const [editText, setEditText] = useState("");
  const fileRef = useRef(null);
  const bottomRef = useRef(null);
  const typingTimeout = useRef(null);

  useEffect(() => {
    chatApi.channels().then(({ data }) => {
      setChannels(data);
      const dmParam = searchParams.get("dm");
      if (dmParam) {
        setActiveType("dm");
        setActiveId(dmParam);
      } else if (data.length) {
        setActiveType("channel");
        setActiveId(data[0].id);
      }
    });
    usersApi
      .directory()
      .then(({ data }) => setDirectory(data.filter((u) => u.id !== user.id)));
  }, []);

  const loadMessages = useCallback(() => {
    if (!activeId) return;
    if (activeType === "channel")
      chatApi.channelMessages(activeId).then(({ data }) => setMessages(data));
    else chatApi.dmHistory(activeId).then(({ data }) => setMessages(data));
  }, [activeId, activeType]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Join/leave channel room
  useEffect(() => {
    if (!socket || activeType !== "channel" || !activeId) return;
    socket.emit("channel:join", activeId);
    return () => socket.emit("channel:leave", activeId);
  }, [socket, activeType, activeId]);

  // Live listeners
  useEffect(() => {
    if (!socket) return;
    const onChannelMsg = (msg) => {
      if (activeType === "channel" && msg.channel_id === activeId)
        setMessages((prev) => [...prev, msg]);
    };
    const onDmMsg = (msg) => {
      if (
        activeType === "dm" &&
        (msg.sender_id === activeId || msg.receiver_id === activeId)
      ) {
        setMessages((prev) => [...prev, msg]);
        socket.emit("dm:seen", { otherUserId: activeId });
      }
    };
    const onSeen = ({ by }) => {
      if (activeType === "dm" && by === activeId) {
        setMessages((prev) =>
          prev.map((m) =>
            m.sender_id === user.id ? { ...m, status: "seen" } : m,
          ),
        );
      }
    };
    const onTyping = ({ userId, typing }) => {
      if (activeType === "dm" && userId === activeId)
        setTypingUser(typing ? userId : null);
    };
    const onChannelUpdated = (msg) => {
      if (activeType === "channel" && msg.channel_id === activeId)
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, ...msg } : m)),
        );
    };
    const onDmUpdated = (msg) => {
      if (activeType === "dm")
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, ...msg } : m)),
        );
    };
    socket.on("channel:message", onChannelMsg);
    socket.on("dm:message", onDmMsg);
    socket.on("dm:seen", onSeen);
    socket.on("dm:typing", onTyping);
    socket.on("channel:message:updated", onChannelUpdated);
    socket.on("dm:message:updated", onDmUpdated);
    return () => {
      socket.off("channel:message", onChannelMsg);
      socket.off("dm:message", onDmMsg);
      socket.off("dm:seen", onSeen);
      socket.off("dm:typing", onTyping);
      socket.off("channel:message:updated", onChannelUpdated);
      socket.off("dm:message:updated", onDmUpdated);
    };
  }, [socket, activeType, activeId, user.id]);

  const openChannel = (id) => {
    setActiveType("channel");
    setActiveId(id);
    setSearchParams({});
  };
  const openDm = (id) => {
    setActiveType("dm");
    setActiveId(id);
    setSearchParams({ dm: id });
  };

  const send = async (attachment = {}) => {
    const { imageUrl = null, fileUrl = null, fileName = null } = attachment;
    if (!text.trim() && !imageUrl && !fileUrl) return;
    if (activeType === "channel") {
      socket.emit("channel:message", {
        channelId: activeId,
        content: text.trim() || null,
        imageUrl,
        fileUrl,
        fileName,
      });
    } else {
      socket.emit(
        "dm:send",
        {
          receiverId: activeId,
          content: text.trim() || null,
          imageUrl,
          fileUrl,
          fileName,
        },
        ({ data }) => {
          if (data) setMessages((prev) => [...prev, data]);
        },
      );
    }
    setText("");
  };

  const startEdit = (m) => {
    setEditingMsg(m.id);
    setEditText(m.content || "");
  };

  const saveEdit = () => {
    if (activeType === "channel")
      socket.emit("channel:message:edit", {
        messageId: editingMsg,
        content: editText.trim(),
      });
    else
      socket.emit("dm:message:edit", {
        messageId: editingMsg,
        content: editText.trim(),
        otherUserId: activeId,
      });
    setEditingMsg(null);
  };

  const deleteMsg = (m) => {
    if (activeType === "channel")
      socket.emit("channel:message:delete", { messageId: m.id });
    else
      socket.emit("dm:message:delete", {
        messageId: m.id,
        otherUserId: activeId,
      });
  };

  const onPickFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { data } = await uploadApi.file(file);
      if (file.type.startsWith("image/")) {
        await send({ imageUrl: data.url });
      } else {
        await send({ fileUrl: data.url, fileName: file.name });
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const onTypingChange = (val) => {
    setText(val);
    if (activeType !== "dm" || !socket) return;
    socket.emit("dm:typing", { receiverId: activeId, typing: true });
    clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(
      () => socket.emit("dm:typing", { receiverId: activeId, typing: false }),
      1200,
    );
  };

  const activeChannel = channels.find((c) => c.id === activeId);
  const activeDmUser = directory.find((u) => u.id === activeId);

  return (
    <div className="grid lg:grid-cols-[280px_1fr] gap-4 h-[calc(100vh-8.5rem)]">
      {/* Sidebar list */}
      <div className="card p-3 flex flex-col overflow-hidden">
        <p className="sidebar-section-title !px-1">Channels</p>
        <div className="space-y-0.5 mb-3">
          {channels.map((c) => (
            <button
              key={c.id}
              onClick={() => openChannel(c.id)}
              className={`sidebar-link w-full ${activeType === "channel" && activeId === c.id ? "active" : ""}`}
            >
              <Hash size={15} /> {c.name}
            </button>
          ))}
        </div>
        <p className="sidebar-section-title !px-1">Direct Messages</p>
        <div className="space-y-0.5 overflow-y-auto flex-1">
          {directory.map((u) => (
            <button
              key={u.id}
              onClick={() => openDm(u.id)}
              className={`sidebar-link w-full justify-between ${activeType === "dm" && activeId === u.id ? "active" : ""}`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className="relative shrink-0">
                  <span className="h-6 w-6 rounded-full bg-royal-600/10 text-royal-600 dark:text-royal-300 flex items-center justify-center text-[11px] font-semibold">
                    {u.full_name[0]?.toUpperCase()}
                  </span>
                  {onlineUsers.has(u.id) && (
                    <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-500 border border-white dark:border-surface-darkAlt" />
                  )}
                </span>
                <span className="truncate">{u.full_name}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Thread */}
      <div className="card flex flex-col overflow-hidden">
        <div className="px-5 h-14 flex items-center gap-2 border-b border-slate-100 dark:border-white/5 shrink-0">
          {activeType === "channel" ? (
            <>
              <Hash size={16} className="text-royal-500" />
              <p className="font-semibold text-slate-800 dark:text-slate-100">
                {activeChannel?.name || "—"}
              </p>
            </>
          ) : (
            <>
              <Circle
                size={9}
                fill="currentColor"
                className={
                  onlineUsers.has(activeId)
                    ? "text-emerald-500"
                    : "text-slate-300"
                }
              />
              <p className="font-semibold text-slate-800 dark:text-slate-100">
                {activeDmUser?.full_name || "—"}
              </p>
              {typingUser === activeId && (
                <span className="text-xs text-slate-400 ml-1">typing…</span>
              )}
            </>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {messages.map((m) => {
            const mine = m.sender_id === user.id;
            return (
              <div
                key={m.id}
                className={`group flex ${mine ? "justify-end" : "justify-start"}`}
              >
                {mine && !m.deleted && (
                  <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 mr-1.5 transition-opacity self-center">
                    {m.content && (
                      <button
                        onClick={() => startEdit(m)}
                        className="btn-ghost !p-1.5"
                      >
                        <Pencil size={13} />
                      </button>
                    )}
                    <button
                      onClick={() => deleteMsg(m)}
                      className="btn-ghost !p-1.5 text-red-500"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                )}
                <div
                  className={`max-w-[70%] rounded-2xl px-3.5 py-2.5 ${mine ? "bg-royal-600 text-white rounded-br-sm" : "bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 rounded-bl-sm"}`}
                >
                  {activeType === "channel" && !mine && (
                    <p className="text-[11px] font-semibold text-royal-500 mb-0.5">
                      {m.sender?.full_name}
                    </p>
                  )}

                  {m.deleted ? (
                    <p className="text-sm italic opacity-70">
                      This message was deleted
                    </p>
                  ) : editingMsg === m.id ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        className="input !py-1.5 !text-sm !bg-white/20 !border-white/30 text-white placeholder:text-white/60"
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && saveEdit()}
                        autoFocus
                      />
                      <button onClick={saveEdit} className="btn-ghost !p-1.5">
                        <Check size={14} />
                      </button>
                      <button
                        onClick={() => setEditingMsg(null)}
                        className="btn-ghost !p-1.5"
                      >
                        <XIcon size={14} />
                      </button>
                    </div>
                  ) : (
                    <>
                      {m.image_url && (
                        <img
                          src={m.image_url}
                          alt="attachment"
                          className="rounded-lg mb-1.5 max-h-56 object-cover"
                        />
                      )}
                      {m.file_url && (
                        <a
                          href={m.file_url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-2 mb-1.5 bg-black/10 dark:bg-white/10 rounded-lg px-3 py-2 text-sm underline"
                        >
                          <FileText size={16} /> {m.file_name || "Download file"}
                        </a>
                      )}
                      {m.content && (
                        <p className="text-sm whitespace-pre-wrap break-words">
                          {m.content}
                        </p>
                      )}
                    </>
                  )}

                  <div
                    className={`flex items-center gap-1 mt-1 ${mine ? "justify-end text-white/70" : "justify-start text-slate-400"}`}
                  >
                    {m.edited && !m.deleted && (
                      <span className="text-[10px] italic">edited</span>
                    )}
                    <span className="text-[10px]">
                      {format(new Date(m.created_at), "h:mm a")}
                    </span>
                    {mine &&
                      activeType === "dm" &&
                      !m.deleted &&
                      (m.status === "seen" ? (
                        <CheckCheck size={13} className="text-sky-300" />
                      ) : m.status === "delivered" ? (
                        <CheckCheck size={13} />
                      ) : (
                        <Check size={13} />
                      ))}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        <div className="p-3 border-t border-slate-100 dark:border-white/5 flex items-center gap-2 shrink-0">
          <input ref={fileRef} type="file" hidden onChange={onPickFile} />
          <button
            className="btn-ghost !p-2.5"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
          >
            <ImageIcon size={18} />
          </button>
          <input
            className="input flex-1"
            placeholder="Type a message…"
            value={text}
            onChange={(e) => onTypingChange(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
          />
          <button className="btn-primary !px-3.5" onClick={() => send()}>
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}