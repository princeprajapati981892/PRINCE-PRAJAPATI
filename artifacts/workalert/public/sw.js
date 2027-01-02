/* WorkAlert service worker: push display + local reminder scheduling. */

const REMINDERS_URL = new URL(self.registration.scope + "reminders.json").href;

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Server-sent push (bare push, no payload): fetch current reminder state and
// show a notification for what is due.
self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      let tasks = [];
      try {
        const res = await fetch(REMINDERS_URL, { cache: "no-store" });
        if (res.ok) {
          const body = await res.json();
          if (Array.isArray(body.tasks)) tasks = body.tasks;
        }
      } catch (_) {
        // Offline or fetch failed: fall back to a generic notification only
        // if we cannot confirm there is nothing to show.
        return self.registration.showNotification("WorkAlert", {
          body: "You have reminders. Open WorkAlert to see them.",
          tag: "workalert-generic",
          data: { url: "/" },
        });
      }

      const now = Date.now();
      const client = await self.clients.matchAll({ type: "window" });
      const appOpen = client.length > 0;
      if (appOpen) return; // the open app shows reminders itself

      for (const task of tasks.slice(0, 3)) {
        await self.registration.showNotification(task.title, {
          body: task.body,
          tag: task.tag,
          data: { url: "/", taskId: task.taskId },
          requireInteraction: true,
        });
      }
      if (tasks.length > 3) {
        await self.registration.showNotification("WorkAlert", {
          body: `${tasks.length - 3} more task${
            tasks.length - 3 > 1 ? "s" : ""
          } need attention. Open WorkAlert to see them.`,
          tag: "workalert-overflow",
          data: { url: "/" },
        });
      }
    })(),
  );
});

// In-app fallback channel: the page asks the SW to show a notification while
// the app is open (browser Notification API needs no SW, but routing through
// the SW keeps behavior consistent).
self.addEventListener("message", (event) => {
  const msg = event.data;
  if (!msg || msg.type !== "show-notification") return;
  const { title, body, tag, taskId } = msg;
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      data: { url: "/", taskId },
      requireInteraction: true,
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  const notification = event.notification;
  const action = event.action;
  const taskId = notification.data && notification.data.taskId;

  notification.close();

  event.waitUntil(
    (async () => {
      const clientList = await self.clients.matchAll({ type: "window" });

      if (action === "snooze" && taskId) {
        for (const client of clientList) {
          client.postMessage({ type: "snooze-task", taskId });
        }
        // Confirm with a short transient notification.
        await self.registration.showNotification("Snoozed", {
          body: "We will remind you again in 15 minutes.",
          tag: "workalert-snoozed",
        });
        return;
      }
      if (action === "complete" && taskId) {
        for (const client of clientList) {
          client.postMessage({ type: "complete-task", taskId });
        }
        return;
      }

      // Default: focus or open the app.
      const url = (notification.data && notification.data.url) || "/";
      const existing = clientList[0];
      if (existing) {
        await existing.focus();
        existing.postMessage({ type: "navigate", url });
      } else {
        await self.clients.openWindow(url);
      }
    })(),
  );
});
