import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";
import { useAuth } from "./AuthContext";
import { useSocket } from "./SocketContext";
import { notificationsApi } from "../services/endpoints";
import { playNotificationSound } from "../utils/sound";
import {
  getNotificationRoute,
  requestBrowserNotificationPermission,
  shouldShowBrowserNotification,
  showBrowserNotification,
} from "../utils/browserNotifications";

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user, isAdminLike } = useAuth();
  const { socket } = useSocket();
  const [notifications, setNotifications] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [browserPermission, setBrowserPermission] = useState(
    typeof window !== "undefined" && "Notification" in window
      ? Notification.permission
      : "unsupported",
  );
  const toastId = useRef(0);

  const pushToast = useCallback((toast) => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev, { id, ...toast }]);
    setTimeout(
      () => setToasts((prev) => prev.filter((t) => t.id !== id)),
      4500,
    );
  }, []);

  const requestPermission = useCallback(async () => {
    const result = await requestBrowserNotificationPermission();
    setBrowserPermission(result === "granted" ? "granted" : result);
    return result;
  }, []);

  useEffect(() => {
    if (!user) return;
    notificationsApi
      .list()
      .then(({ data }) => setNotifications(data))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user) return;
    if (typeof window === "undefined" || !("Notification" in window)) return;
    requestPermission();
  }, [user, requestPermission]);

  useEffect(() => {
    if (!socket) return;
    const handler = (n) => {
      const activeBranchId =
        localStorage.getItem("bp_branch_id") || user?.default_branch_id;
      if (n.branch_id && n.branch_id !== activeBranchId) return;
      setNotifications((prev) => [n, ...prev]);
      playNotificationSound();
      pushToast({ title: n.title, message: n.message, tone: "info" });

      if (typeof window === "undefined" || !("Notification" in window)) return;
      const route = getNotificationRoute(
        n,
        isAdminLike ? "/admin" : "/employee",
      );
      if (
        !shouldShowBrowserNotification(n, {
          permission: Notification.permission,
          visibilityState: document.visibilityState,
          hasFocus: document.hasFocus(),
        })
      )
        return;

      showBrowserNotification(n, route);
    };
    socket.on("notification:new", handler);
    return () => socket.off("notification:new", handler);
  }, [socket, pushToast, isAdminLike, user?.default_branch_id]);

  const markRead = async (id) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
    );
    await notificationsApi.markRead(id).catch(() => {});
  };

  const markAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await notificationsApi.markAllRead().catch(() => {});
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        markRead,
        markAllRead,
        pushToast,
        toasts,
        browserPermission,
        requestPermission,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export const useNotifications = () => useContext(NotificationContext);
