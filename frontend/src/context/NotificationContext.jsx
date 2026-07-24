import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from './AuthContext';
import { useSocket } from './SocketContext';
import { notificationsApi } from '../services/endpoints';
import { playNotificationSound } from '../utils/sound';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [notifications, setNotifications] = useState([]);
  const [toasts, setToasts] = useState([]);
  const toastId = useRef(0);

  const pushToast = useCallback((toast) => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev, { id, ...toast }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4500);
  }, []);

  useEffect(() => {
    if (!user) return;
    notificationsApi.list().then(({ data }) => setNotifications(data)).catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!socket) return;
    const handler = (n) => {
      setNotifications((prev) => [n, ...prev]);
      playNotificationSound();
      pushToast({ title: n.title, message: n.message, tone: 'info' });
    };
    socket.on('notification:new', handler);
    return () => socket.off('notification:new', handler);
  }, [socket, pushToast]);

  useEffect(() => {
    if (!socket) return;
    const dmHandler = (msg) => {
      if (window.location.pathname.includes('/chat')) return; // avoid double-noise while chat is open
      playNotificationSound();
    };
    socket.on('dm:message', dmHandler);
    return () => socket.off('dm:message', dmHandler);
  }, [socket]);

  const markRead = async (id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    await notificationsApi.markRead(id).catch(() => {});
  };

  const markAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await notificationsApi.markAllRead().catch(() => {});
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <NotificationContext.Provider value={{ notifications, unreadCount, markRead, markAllRead, pushToast, toasts }}>
      {children}
    </NotificationContext.Provider>
  );
}

export const useNotifications = () => useContext(NotificationContext);
