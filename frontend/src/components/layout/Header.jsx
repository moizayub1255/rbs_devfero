import { useState, useRef, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Menu, Bell, MessageCircle, Circle, BellRing } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useNotifications } from "../../context/NotificationContext";
import { useSocket } from "../../context/SocketContext";
import { adminNav, employeeNav } from "./navConfig";
import { usersApi } from "../../services/endpoints";
import { formatDistanceToNow } from "date-fns";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";

function useTitle() {
  const { pathname } = useLocation();
  const all = [...adminNav, ...employeeNav].flatMap((s) => s.items);
  const match = all.find((i) => pathname === i.path);
  return match?.label || "Dashboard";
}

export default function Header({ onOpenMobile }) {
  const title = useTitle();
  const { theme, toggleTheme } = useTheme();
  const { user, isAdminLike, switchBranch } = useAuth();
  const {
    notifications,
    unreadCount,
    markRead,
    markAllRead,
    browserPermission,
    requestPermission,
  } = useNotifications();
  const { onlineUsers } = useSocket();
  const navigate = useNavigate();

  const [bellOpen, setBellOpen] = useState(false);
  const [msgOpen, setMsgOpen] = useState(false);
  const [directory, setDirectory] = useState([]);
  const bellRef = useRef(null);
  const msgRef = useRef(null);

  useEffect(() => {
    const onClick = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target))
        setBellOpen(false);
      if (msgRef.current && !msgRef.current.contains(e.target))
        setMsgOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  useEffect(() => {
    if (msgOpen && directory.length === 0) {
      usersApi
        .directory()
        .then(({ data }) => setDirectory(data.filter((u) => u.id !== user.id)))
        .catch(() => {});
    }
  }, [msgOpen]);

  const openDm = (userId) => {
    setMsgOpen(false);
    const base = isAdminLike ? "/admin/chat" : "/employee/chat";
    navigate(`${base}?dm=${userId}`);
  };

  const goToNotification = (notification) => {
    const base = isAdminLike ? "/admin" : "/employee";

    switch (notification?.type) {
      case "dm":
        navigate(
          `${base}/chat?dm=${notification.related_id || notification.user_id}`,
        );
        break;
      case "task":
      case "task_due":
      case "task_reminder":
      case "task_overdue":
        navigate(`${base}/tasks`);
        break;
      case "leave":
        navigate(`${base}/leave`);
        break;
      case "attendance":
        navigate(`${base}/attendance`);
        break;
      default:
        navigate(`${base}/dashboard`);
    }

    setBellOpen(false);
  };

  return (
    <header className="app-navbar sticky top-0 z-30 h-16 flex items-center justify-between gap-4 px-4 lg:px-6 border-b border-slate-200 dark:border-white/10 text-slate-900 dark:text-white shadow-sm shadow-slate-900/[0.03]">
      <div className="flex items-center gap-3 min-w-0">
        <button className="lg:hidden btn-ghost !p-2 text-slate-600 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10" onClick={onOpenMobile}>
          <Menu size={20} />
        </button>
        <h1 className="font-display font-bold text-lg text-slate-900 dark:text-white truncate">
          {title}
        </h1>
      </div>

      <div className="flex items-center gap-1.5">
        {user?.role === "admin" && user.branches?.length > 0 && (
          <select
            value={localStorage.getItem("bp_branch_id") || user.branches[0].id}
            onChange={(event) => switchBranch(event.target.value)}
            aria-label="Select office"
            className="h-9 max-w-36 rounded-lg border border-slate-200 dark:border-white/20 bg-slate-50 dark:bg-white/10 px-2 text-xs font-semibold text-slate-700 dark:text-white"
          >
            {user.branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>
        )}
        {typeof window !== "undefined" &&
          "Notification" in window &&
          browserPermission === "default" && (
            <button
              onClick={requestPermission}
              className="btn-ghost !px-2.5 !py-2 text-xs font-medium text-slate-600 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10"
              title="Enable desktop alerts"
            >
              <BellRing size={15} className="mr-1 inline" />
              Alerts
            </button>
          )}

        {/* Notifications */}
        <div className="relative" ref={bellRef}>
          <button
            onClick={() => setBellOpen((v) => !v)}
            className="btn-ghost !p-2.5 relative text-slate-600 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <Bell size={19} />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 h-4 min-w-[16px] px-1 rounded-full bg-royal-600 text-white text-[10px] font-bold flex items-center justify-center">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>
          {bellOpen && (
            <div className="absolute right-0 mt-2 w-80 card p-0 overflow-hidden animate-popIn">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-white/5">
                <p className="font-semibold text-sm text-slate-800 dark:text-slate-100">
                  Notifications
                </p>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllRead}
                    className="text-xs font-medium text-royal-600 dark:text-royal-300 hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-white/5">
                {notifications.length === 0 && (
                  <p className="text-sm text-slate-400 text-center py-8">
                    No notifications yet
                  </p>
                )}
                {notifications.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => {
                      markRead(n.id);
                      goToNotification(n);
                    }}
                    className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-white/5 flex gap-2 ${!n.is_read ? "bg-royal-50/50 dark:bg-royal-500/5" : ""}`}
                  >
                    {!n.is_read && (
                      <Circle
                        size={7}
                        fill="currentColor"
                        className="text-royal-500 mt-1.5 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
                        {n.title}
                      </p>
                      {n.message && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                          {n.message}
                        </p>
                      )}
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {formatDistanceToNow(new Date(n.created_at), {
                          addSuffix: true,
                        })}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Theme Toggle */}
        <button
          onClick={toggleTheme}
          className="btn-ghost !p-2.5 text-slate-600 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10"
          title="Toggle theme"
        >
          {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
        </button>

        {/* Direct messages */}
        <div className="relative" ref={msgRef}>
          <button
            onClick={() => setMsgOpen((v) => !v)}
            className="btn-ghost !p-2.5 text-slate-600 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <MessageCircle size={19} />
          </button>
          {msgOpen && (
            <div className="absolute right-0 mt-2 w-72 card p-0 overflow-hidden animate-popIn">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-white/5">
                <p className="font-semibold text-sm text-slate-800 dark:text-slate-100">
                  Message a teammate
                </p>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-white/5">
                {directory.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => openDm(u.id)}
                    className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-white/5 flex items-center gap-2.5"
                  >
                    <div className="relative shrink-0">
                      <div className="h-8 w-8 rounded-full bg-royal-600/10 text-royal-600 dark:text-royal-300 flex items-center justify-center text-xs font-semibold">
                        {u.full_name?.[0]?.toUpperCase()}
                      </div>
                      {onlineUsers.has(u.id) && (
                        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-royal-400 border-2 border-white dark:border-surface-darkAlt" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
                        {u.full_name}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {u.department}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
