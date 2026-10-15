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
  Phone,
  Video,
  PhoneCall,
} from "lucide-react";
import { format, isSameDay, isToday, isYesterday } from "date-fns";
import { chatApi, usersApi, uploadApi } from "../services/endpoints";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationContext";
import { getErrorMessage } from "../utils/apiError";
import { useSocket } from "../context/SocketContext";
import { useCall } from "../context/CallContext";
import Modal from "../components/common/Modal";
import api from "../services/api";

export default function TeamChat() {
  const { user, isAdminLike } = useAuth();
  const { startDmCall, startGroupCall } = useCall();
  const { socket, onlineUsers } = useSocket();
  const [searchParams, setSearchParams] = useSearchParams();
  const { pushToast } = useNotifications();

  const [channels, setChannels] = useState([]);
  const [directory, setDirectory] = useState([]);
  const [groups, setGroups] = useState([]);
  const [activeType, setActiveType] = useState("channel"); // 'channel' | 'group' | 'dm'
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [draggingFile, setDraggingFile] = useState(false);
  const [typingUser, setTypingUser] = useState(null);
  const [editingMsg, setEditingMsg] = useState(null);
  const [editText, setEditText] = useState("");
  const [previewImage, setPreviewImage] = useState(null);
  const [unread, setUnread] = useState({ channels: {}, groups: {}, dms: {} });

  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupMembers, setNewGroupMembers] = useState([]);

  const fileRef = useRef(null);
  const bottomRef = useRef(null);
  const typingTimeout = useRef(null);
  const messageRequestRef = useRef(0);

  const activeChannel = channels.find((c) => c?.id === activeId);
  const activeDmUser = directory.find((u) => u?.id === activeId);
  const activeGroup = groups.find((g) => g?.id === activeId);

  // ---- Initial load ----
  useEffect(() => {
    if (!user?.id) return;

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

    chatApi
      .groups()
      .then(({ data }) => setGroups((data || []).filter(Boolean)));
    usersApi
      .directory()
      .then(({ data }) => setDirectory(data.filter((u) => u.id !== user.id)));
    chatApi.unread().then(({ data }) => setUnread(data));
  }, [user?.id]);

  const sortMessages = useCallback((list = []) => {
    return [...list].sort(
      (a, b) => new Date(a.created_at) - new Date(b.created_at),
    );
  }, []);

  const loadMessages = useCallback(() => {
    if (!activeId) return;
    const requestId = ++messageRequestRef.current;
    const applyMessages = ({ data }) => {
      if (requestId === messageRequestRef.current)
        setMessages(sortMessages(data || []));
    };
    if (activeType === "channel")
      chatApi.channelMessages(activeId).then(applyMessages);
    else if (activeType === "group")
      chatApi.groupMessages(activeId).then(applyMessages);
    else chatApi.dmHistory(activeId).then(applyMessages);
  }, [activeId, activeType, sortMessages]);

  useEffect(() => {
    setMessages([]);
    setTypingUser(null);
    setEditingMsg(null);
    setEditText("");
    loadMessages();
  }, [loadMessages]);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Join every visible channel and group room so unread counts update in real-time
  useEffect(() => {
    if (!socket) return;
    channels.forEach((c) => socket.emit("channel:join", c.id));
    return () => channels.forEach((c) => socket.emit("channel:leave", c.id));
  }, [socket, channels]);

  useEffect(() => {
    if (!socket) return;
    groups.forEach((g) => socket.emit("group:join", g.id));
    return () => groups.forEach((g) => socket.emit("group:leave", g.id));
  }, [socket, groups]);

  // ---- Live listeners ----
  useEffect(() => {
    if (!socket || !user?.id) return;

    const onChannelMsg = (msg) => {
      if (activeType === "channel" && msg.channel_id === activeId) {
        setMessages((prev) => sortMessages([...prev, msg]));
      } else {
        setUnread((prev) => ({
          ...prev,
          channels: {
            ...prev.channels,
            [msg.channel_id]: (prev.channels[msg.channel_id] || 0) + 1,
          },
        }));
      }
    };

    const onGroupMsg = (msg) => {
      if (activeType === "group" && msg.group_id === activeId) {
        setMessages((prev) => sortMessages([...prev, msg]));
      } else {
        setUnread((prev) => ({
          ...prev,
          groups: {
            ...prev.groups,
            [msg.group_id]: (prev.groups[msg.group_id] || 0) + 1,
          },
        }));
      }
    };

    const onDmMsg = (msg) => {
      if (
        activeType === "dm" &&
        (msg.sender_id === activeId || msg.receiver_id === activeId)
      ) {
        setMessages((prev) => sortMessages([...prev, msg]));
        socket.emit("dm:seen", { otherUserId: activeId });
      } else if (msg.receiver_id === user.id) {
        setUnread((prev) => ({
          ...prev,
          dms: {
            ...prev.dms,
            [msg.sender_id]: (prev.dms[msg.sender_id] || 0) + 1,
          },
        }));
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
      if (activeType === "channel" && msg.channel_id === activeId) {
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, ...msg } : m)),
        );
      }
    };

    const onGroupUpdated = (msg) => {
      if (activeType === "group" && msg.group_id === activeId) {
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, ...msg } : m)),
        );
      }
    };

    const onDmUpdated = (msg) => {
      if (activeType === "dm") {
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, ...msg } : m)),
        );
      }
    };

    socket.on("channel:message", onChannelMsg);
    socket.on("group:message", onGroupMsg);
    socket.on("dm:message", onDmMsg);
    socket.on("dm:seen", onSeen);
    socket.on("dm:typing", onTyping);
    socket.on("channel:message:updated", onChannelUpdated);
    socket.on("group:message:updated", onGroupUpdated);
    socket.on("dm:message:updated", onDmUpdated);

    return () => {
      socket.off("channel:message", onChannelMsg);
      socket.off("group:message", onGroupMsg);
      socket.off("dm:message", onDmMsg);
      socket.off("dm:seen", onSeen);
      socket.off("dm:typing", onTyping);
      socket.off("channel:message:updated", onChannelUpdated);
      socket.off("group:message:updated", onGroupUpdated);
      socket.off("dm:message:updated", onDmUpdated);
    };
  }, [socket, activeType, activeId, user?.id, activeDmUser?.full_name]);

  // ---- Open a thread (clears its unread badge) ----
  const openChannel = (id) => {
    messageRequestRef.current += 1;
    setMessages([]);
    setActiveType("channel");
    setActiveId(id);
    setSearchParams({});
    chatApi.markChannelRead(id).then(() =>
      setUnread((prev) => ({
        ...prev,
        channels: { ...prev.channels, [id]: 0 },
      })),
    );
  };

  const openGroup = (id) => {
    messageRequestRef.current += 1;
    setMessages([]);
    setActiveType("group");
    setActiveId(id);
    setSearchParams({});
    chatApi
      .markGroupRead(id)
      .then(() =>
        setUnread((prev) => ({ ...prev, groups: { ...prev.groups, [id]: 0 } })),
      );
  };

  const openDm = (id) => {
    messageRequestRef.current += 1;
    setMessages([]);
    setActiveType("dm");
    setActiveId(id);
    setSearchParams({ dm: id });
    // dmHistory() already marks incoming messages as seen server-side
    setUnread((prev) => ({ ...prev, dms: { ...prev.dms, [id]: 0 } }));
  };

  const send = async (attachment = {}) => {
    const { imageUrl = null, fileUrl = null, fileName = null } = attachment;
    if (!text.trim() && !imageUrl && !fileUrl) return;
    if (!socket || !activeId) return;

    if (activeType === "channel") {
      socket.emit("channel:message", {
        channelId: activeId,
        content: text.trim() || null,
        imageUrl,
        fileUrl,
        fileName,
      });
    } else if (activeType === "group") {
      socket.emit("group:message", {
        groupId: activeId,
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
          if (data) setMessages((prev) => sortMessages([...prev, data]));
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
    if (!editingMsg || !editText.trim() || !socket) return;
    if (activeType === "channel")
      socket.emit("channel:message:edit", {
        messageId: editingMsg,
        content: editText.trim(),
      });
    else if (activeType === "group")
      socket.emit("group:message:edit", {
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
    setEditText("");
  };

  const deleteMsg = (m) => {
    if (!socket) return;
    if (activeType === "channel")
      socket.emit("channel:message:delete", { messageId: m.id });
    else if (activeType === "group")
      socket.emit("group:message:delete", { messageId: m.id });
    else
      socket.emit("dm:message:delete", {
        messageId: m.id,
        otherUserId: activeId,
      });
  };

  const uploadFile = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const { data } = await uploadApi.file(file);
      if (file.type.startsWith("image/")) await send({ imageUrl: data.url });
      else
        await send({ fileUrl: data.url, fileName: data.fileName || file.name });
    } catch (error) {
      pushToast?.({
        title: "Upload failed",
        message: getErrorMessage?.(error) || "Could not upload the file.",
      });
      console.error("File upload failed:", error);
    } finally {
      setUploading(false);
    }
  };

  const onPickFile = async (e) => {
    await uploadFile(e.target.files?.[0]);
    e.target.value = "";
  };

  const onDropFile = async (e) => {
    e.preventDefault();
    setDraggingFile(false);
    await uploadFile(e.dataTransfer.files?.[0]);
  };

  const onTypingChange = (val) => {
    setText(val);
    if (activeType !== "dm" || !socket || !activeId) return;
    socket.emit("dm:typing", { receiverId: activeId, typing: true });
    clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(
      () => socket.emit("dm:typing", { receiverId: activeId, typing: false }),
      1200,
    );
  };

  const downloadFile = async (event, url, name) => {
    event.preventDefault();
    try {
      const { data } = await api.get("/upload/download", {
        params: { url, name },
        responseType: "blob",
        skipAuthRedirect: true,
      });
      const objectUrl = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (error) {
      pushToast?.({
        title: "Download failed",
        message: getErrorMessage?.(error) || "Could not download the file.",
      });
    }
  };

  const getMessageDateLabel = (messageDate, previousDate) => {
    if (previousDate && isSameDay(messageDate, previousDate)) return null;
    if (isToday(messageDate)) return "Today";
    if (isYesterday(messageDate)) return "Yesterday";
    return format(messageDate, "MMM d, yyyy");
  };

  return (
    <div className="grid lg:grid-cols-[280px_1fr] gap-4 h-[calc(100vh-8.5rem)]">
      {/* Sidebar */}
      <div className="card p-3 flex flex-col overflow-y-auto">
        <p className="sidebar-section-title !px-1 flex items-center justify-between">
          <span>Groups</span>
          {(user?.department === "Management" || isAdminLike) && (
            <button
              type="button"
              onClick={() => setNewGroupOpen(true)}
              className="text-royal-500 hover:underline text-[10px] normal-case font-semibold"
            >
              + New
            </button>
          )}
        </p>
        <div className="space-y-0.5 mb-3">
          {groups.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => openGroup(g.id)}
              className={`sidebar-link w-full justify-between ${activeType === "group" && activeId === g.id ? "active" : ""}`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <Hash size={15} /> <span className="truncate">{g.name}</span>
              </span>
              {unread.groups?.[g.id] > 0 && (
                <span className="h-5 min-w-[20px] px-1.5 rounded-full bg-royal-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  {unread.groups[g.id]}
                </span>
              )}
            </button>
          ))}
        </div>

        <p className="sidebar-section-title !px-1">Channels</p>
        <div className="space-y-0.5 mb-3">
          {channels.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => openChannel(c.id)}
              className={`sidebar-link w-full justify-between ${activeType === "channel" && activeId === c.id ? "active" : ""}`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <Hash size={15} /> <span className="truncate">{c.name}</span>
              </span>
              {unread.channels?.[c.id] > 0 && (
                <span className="h-5 min-w-[20px] px-1.5 rounded-full bg-royal-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  {unread.channels[c.id]}
                </span>
              )}
            </button>
          ))}
        </div>

        <p className="sidebar-section-title !px-1">Direct Messages</p>
        <div className="space-y-0.5">
          {directory.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => openDm(u.id)}
              className={`sidebar-link w-full justify-between ${activeType === "dm" && activeId === u.id ? "active" : ""}`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className="relative shrink-0">
                  <span className="h-6 w-6 rounded-full bg-royal-600/10 text-royal-600 dark:text-royal-300 flex items-center justify-center text-[11px] font-semibold">
                    {u.full_name?.[0]?.toUpperCase()}
                  </span>
                  {onlineUsers.has(u.id) && (
                    <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-500 border border-white dark:border-surface-darkAlt" />
                  )}
                </span>
                <span className="truncate">{u.full_name}</span>
              </span>
              {unread.dms?.[u.id] > 0 && (
                <span className="h-5 min-w-[20px] px-1.5 rounded-full bg-royal-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  {unread.dms[u.id]}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Thread */}
      <div
        className={`card relative flex flex-col overflow-hidden ${draggingFile ? "ring-2 ring-royal-500 ring-inset" : ""}`}
        onDragEnter={(e) => {
          e.preventDefault();
          if (e.dataTransfer.types.includes("Files")) setDraggingFile(true);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget))
            setDraggingFile(false);
        }}
        onDrop={onDropFile}
      >
        {draggingFile && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/80 dark:bg-surface-darkAlt/80 pointer-events-none">
            <div className="rounded-xl border-2 border-dashed border-royal-500 bg-royal-50 dark:bg-royal-950/40 px-6 py-5 text-center">
              <FileText size={24} className="mx-auto mb-2 text-royal-500" />
              <p className="text-sm font-semibold text-royal-600 dark:text-royal-300">
                Drop file to send
              </p>
            </div>
          </div>
        )}
        <div className="px-5 h-14 flex items-center justify-between gap-2 border-b border-slate-100 dark:border-white/5 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {activeType === "channel" ? (
              <>
                <Hash size={16} className="text-royal-500" />
                <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {activeChannel?.name || "—"}
                </p>
              </>
            ) : activeType === "group" ? (
              <>
                <Hash size={16} className="text-royal-500" />
                <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {activeGroup?.name || "—"}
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
                <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {activeDmUser?.full_name || "—"}
                </p>
                {typingUser === activeId && (
                  <span className="text-xs text-slate-400 ml-1 shrink-0">
                    typing…
                  </span>
                )}
              </>
            )}
          </div>

          {activeType === "dm" && activeDmUser && (
            <div className="flex gap-1 shrink-0">
              <button
                className="btn-ghost !p-2"
                title="Voice call"
                onClick={() => startDmCall(activeDmUser, "audio")}
              >
                <Phone size={17} />
              </button>
              <button
                className="btn-ghost !p-2"
                title="Video call"
                onClick={() => startDmCall(activeDmUser, "video")}
              >
                <Video size={17} />
              </button>
            </div>
          )}
          {activeType === "group" && activeGroup && (
            <button
              className="btn-ghost !p-2 shrink-0"
              title="Start group call"
              onClick={() => startGroupCall(activeGroup, "video")}
            >
              <PhoneCall size={17} />
            </button>
          )}
        </div>

        {previewImage && (
          <Modal
            open={Boolean(previewImage)}
            onClose={() => setPreviewImage(null)}
            title="Image preview"
            width="max-w-4xl"
          >
            <div className="flex flex-col items-center gap-4">
              <img
                src={previewImage}
                alt="Preview"
                className="max-h-[75vh] w-auto rounded-xl object-contain bg-slate-100 dark:bg-slate-800"
              />
              <a
                href={previewImage}
                download
                className="btn-primary !px-4 !py-2 text-sm"
              >
                Download image
              </a>
            </div>
          </Modal>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {messages.reduce((acc, m, index) => {
            const mine = m.sender_id === user.id;
            const messageDate = new Date(m.created_at);
            const previousMessage = messages[index - 1];
            const previousDate = previousMessage
              ? new Date(previousMessage.created_at)
              : null;
            const label = getMessageDateLabel(messageDate, previousDate);

            if (label) {
              acc.push(
                <div key={`${m.id}-label`} className="flex justify-center">
                  <span className="rounded-full bg-slate-100 dark:bg-white/10 px-3 py-1 text-xs font-semibold text-slate-500">
                    {label}
                  </span>
                </div>,
              );
            }

            acc.push(
              <div
                key={m.id}
                className={`group flex ${mine ? "justify-end" : "justify-start"}`}
              >
                {mine && !m.deleted && (
                  <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 mr-1.5 transition-opacity self-center">
                    {m.content && (
                      <button
                        type="button"
                        onClick={() => startEdit(m)}
                        className="btn-ghost !p-1.5"
                      >
                        <Pencil size={13} />
                      </button>
                    )}
                    <button
                      type="button"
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
                  {(activeType === "channel" || activeType === "group") &&
                    !mine && (
                      <p className="text-[11px] font-semibold text-royal-500 mb-0.5">
                        {m.sender?.full_name}
                      </p>
                    )}

                  {m.call_event ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        {(m.call_event === "incoming" ||
                          m.call_event === "started") && (
                          <PhoneCall
                            size={14}
                            className={
                              mine ? "text-white/80" : "text-royal-500"
                            }
                          />
                        )}
                        {(m.call_event === "ended" ||
                          m.call_event === "missed") && (
                          <Phone
                            size={14}
                            className={
                              mine ? "text-white/80" : "text-slate-500"
                            }
                          />
                        )}
                        <p className="text-sm font-medium">
                          {m.call_event === "incoming"
                            ? "Incoming call"
                            : m.call_event === "started"
                              ? "Call started"
                              : m.call_event === "missed"
                                ? "Call not answered"
                                : "Call ended"}
                        </p>
                      </div>
                      <p className="text-[10px] opacity-75">
                        {format(messageDate, "h:mm a")}
                      </p>
                    </div>
                  ) : m.deleted ? (
                    <p className="text-sm italic opacity-70">
                      This message was deleted
                    </p>
                  ) : editingMsg === m.id ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        className="input !py-1.5 !text-sm !bg-white/20 !border-white/30 text-white placeholder:text-white/60"
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveEdit();
                          if (e.key === "Escape") {
                            setEditingMsg(null);
                            setEditText("");
                          }
                        }}
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={saveEdit}
                        className="btn-ghost !p-1.5"
                      >
                        <Check size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMsg(null);
                          setEditText("");
                        }}
                        className="btn-ghost !p-1.5"
                      >
                        <XIcon size={14} />
                      </button>
                    </div>
                  ) : (
                    <>
                      {m.image_url && (
                        <button
                          type="button"
                          onClick={() => setPreviewImage(m.image_url)}
                          className="inline-block mb-1.5 rounded-lg overflow-hidden border border-black/5 dark:border-white/10 bg-slate-100 dark:bg-slate-800"
                          aria-label="Open image preview"
                        >
                          <img
                            src={m.image_url}
                            alt="attachment"
                            className="max-h-56 object-cover cursor-pointer hover:opacity-95 transition-opacity"
                            loading="lazy"
                          />
                        </button>
                      )}
                      {m.file_url && (
                        <a
                          href={m.file_url}
                          onClick={(event) =>
                            downloadFile(
                              event,
                              m.file_url,
                              m.file_name || "download",
                            )
                          }
                          className="flex items-center gap-2 mb-1.5 bg-black/10 dark:bg-white/10 rounded-lg px-3 py-2 text-sm underline"
                        >
                          <FileText size={16} />
                          {m.file_name || "Download file"}
                        </a>
                      )}
                      {m.content && (
                        <p className="text-sm whitespace-pre-wrap break-words">
                          {m.content}
                        </p>
                      )}
                    </>
                  )}

                  {!m.call_event && (
                    <div
                      className={`flex items-center gap-1 mt-1 ${mine ? "justify-end text-white/70" : "justify-start text-slate-400"}`}
                    >
                      {m.edited && !m.deleted && (
                        <span className="text-[10px] italic">edited</span>
                      )}
                      <span className="text-[10px]">
                        {format(messageDate, "h:mm a")}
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
                  )}
                </div>
              </div>,
            );
            return acc;
          }, [])}
          <div ref={bottomRef} />
        </div>

        <div className="p-3 border-t border-slate-100 dark:border-white/5 flex items-center gap-2 shrink-0">
          <input
            ref={fileRef}
            type="file"
            accept="image/*,.pdf,.doc,.docx,.rar,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.rar"
            hidden
            onChange={onPickFile}
          />
          <button
            type="button"
            className="btn-ghost !p-2.5"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
          >
            <ImageIcon size={18} />
          </button>
          <textarea
            className="input flex-1"
            placeholder="Type a message…"
            value={text}
            onChange={(e) => onTypingChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
          />
          <button
            type="button"
            className="btn-primary !px-3.5"
            onClick={() => send()}
          >
            <Send size={16} />
          </button>
        </div>
      </div>

      {/* Create Group Modal */}
      {newGroupOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setNewGroupOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-surface-lightAlt dark:bg-surface-darkAlt p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-slate-800 dark:text-slate-100">
                Create Group
              </h2>
              <button
                type="button"
                onClick={() => setNewGroupOpen(false)}
                className="btn-ghost !p-1.5"
                aria-label="Close"
              >
                <XIcon size={17} />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="label">Group Name</label>
                <input
                  className="input"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="Enter group name"
                />
              </div>
              <div>
                <label className="label">Members</label>
                <div className="max-h-48 overflow-y-auto space-y-1 border border-slate-200 dark:border-white/10 rounded-xl p-2">
                  {directory.map((u) => (
                    <label
                      key={u.id}
                      className="flex items-center gap-2 text-sm px-2 py-1.5 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        className="accent-royal-600"
                        checked={newGroupMembers.includes(u.id)}
                        onChange={(e) =>
                          setNewGroupMembers((prev) =>
                            e.target.checked
                              ? [...prev, u.id]
                              : prev.filter((id) => id !== u.id),
                          )
                        }
                      />
                      {u.full_name}
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setNewGroupOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={!newGroupName.trim()}
                  onClick={async () => {
                    try {
                      const { data } = await chatApi.createGroup({
                        name: newGroupName.trim(),
                        member_ids: newGroupMembers,
                      });
                      setGroups((prev) => [...prev, data]);
                      setNewGroupOpen(false);
                      setNewGroupName("");
                      setNewGroupMembers([]);
                    } catch (error) {
                      console.error("Failed to create group:", error);
                    }
                  }}
                >
                  Create
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
