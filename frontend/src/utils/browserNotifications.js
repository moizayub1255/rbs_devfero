export function buildNotificationUrl(notification, basePath = "/employee") {
  if (!notification) return `${basePath}/dashboard`;

  switch (notification.type) {
    case "dm":
      return `${basePath}/chat?dm=${notification.related_id || notification.user_id || ""}`;
    case "task":
    case "task_due":
    case "task_reminder":
    case "task_overdue":
      return `${basePath}/tasks`;
    case "leave":
      return `${basePath}/leave`;
    case "attendance":
      return `${basePath}/attendance`;
    case "group":
      return `${basePath}/chat?group=${notification.related_id || ""}`;
    default:
      return `${basePath}/dashboard`;
  }
}

export function getNotificationRoute(notification, baseUrl = "") {
  const basePath = (baseUrl || "/employee").replace(/\/$/, "");
  return buildNotificationUrl(notification, basePath);
}

export function shouldShowBrowserNotification(notification, state = {}) {
  if (!notification) return false;

  const permission =
    state.permission ??
    (typeof Notification !== "undefined" ? Notification.permission : null);
  if (!permission) return false;

  const visibilityState =
    state.visibilityState ??
    (typeof document !== "undefined" ? document.visibilityState : "hidden");
  const hasFocus =
    typeof state.hasFocus === "boolean"
      ? state.hasFocus
      : typeof document !== "undefined"
        ? document.hasFocus()
        : false;

  if (permission !== "granted") return false;
  if (visibilityState === "visible" && hasFocus) return false;

  return true;
}

export async function requestBrowserNotificationPermission() {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }

  if (Notification.permission === "granted") return "granted";
  if (Notification.permission === "denied") return "denied";

  return Notification.requestPermission();
}

export function showBrowserNotification(notification, route, options = {}) {
  if (typeof window === "undefined" || typeof Notification === "undefined")
    return null;
  if (Notification.permission !== "granted") return null;

  const shouldShow = shouldShowBrowserNotification(notification, {
    permission: Notification.permission,
    visibilityState: document.visibilityState,
    hasFocus: document.hasFocus(),
  });

  if (!shouldShow) return null;

  const browserNotification = new Notification(
    notification.title || "New notification",
    {
      body: notification.message || "",
      tag: String(notification.id || Date.now()),
      silent: false,
      ...options,
    },
  );

  browserNotification.onclick = () => {
    window.focus();
    if (route) window.location.href = route;
    browserNotification.close();
  };

  return browserNotification;
}
