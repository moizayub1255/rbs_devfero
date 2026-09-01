import test from "node:test";
import assert from "node:assert/strict";

import {
  getNotificationRoute,
  shouldShowBrowserNotification,
} from "./browserNotifications.js";

test("builds chat routes for DM notifications", () => {
  assert.equal(
    getNotificationRoute(
      { type: "dm", related_id: 42 },
      "https://portal.example.com",
    ),
    "https://portal.example.com/chat?dm=42",
  );
  assert.equal(
    getNotificationRoute(
      { type: "group", related_id: 8 },
      "https://portal.example.com",
    ),
    "https://portal.example.com/chat?group=8",
  );
});

test("shows browser notifications only when the page is hidden or unfocused", () => {
  assert.equal(
    shouldShowBrowserNotification(
      { title: "Hi" },
      { permission: "granted", visibilityState: "hidden", hasFocus: false },
    ),
    true,
  );
  assert.equal(
    shouldShowBrowserNotification(
      { title: "Hi" },
      { permission: "granted", visibilityState: "visible", hasFocus: true },
    ),
    false,
  );
  assert.equal(
    shouldShowBrowserNotification(
      { title: "Hi" },
      { permission: "default", visibilityState: "hidden", hasFocus: false },
    ),
    false,
  );
});
