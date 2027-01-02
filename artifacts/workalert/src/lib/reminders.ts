import { supabase, SUPABASE_URL } from "@/lib/supabase";
import type { Task, UserSettings } from "@/lib/types";
import { dueDateTime, isOverdue, STATUS_LABELS } from "@/lib/types";

/* Service worker registration */
export async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register("/sw.js");
    return reg;
  } catch {
    return null;
  }
}

/* Browser notification permission */
export function notificationPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!("Notification" in window)) return "denied";
  return Notification.requestPermission();
}

/* Push subscription (works when app closed, where the browser supports it) */
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i);
  return output;
}

export async function subscribeToPush(
  userId: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    if (!("PushManager" in window) || !("serviceWorker" in navigator)) {
      return { ok: false, error: "Push is not supported in this browser." };
    }
    const reg = await navigator.serviceWorker.ready;

    // Fetch the public VAPID key the server stored in app.config.
    const res = await fetch(`${SUPABASE_URL}/functions/v1/send-reminders`, {
      method: "GET",
      headers: { Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token ?? ""}` },
    });
    if (!res.ok) {
      return { ok: false, error: `Could not load push settings (${res.status}).` };
    }
    const config = await res.json();
    if (!config.vapidPublicKey) {
      return { ok: false, error: "Push settings are not configured yet." };
    }

    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(config.vapidPublicKey),
      });
    }
    const json = sub.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      return { ok: false, error: "Browser returned an incomplete push subscription." };
    }

    const { error } = await supabase.from("push_subscriptions").upsert(
      {
        user_id: userId,
        endpoint: json.endpoint,
        p256h: json.keys.p256dh,
        auth: json.keys.auth,
      },
      { onConflict: "endpoint" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Push subscription failed.",
    };
  }
}

export async function unsubscribePush(userId: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const { error } = await supabase
      .from("push_subscriptions")
      .delete()
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) await sub.unsubscribe();
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not disable push.",
    };
  }
}

/* Local reminder engine (in-app loop) */

interface ShownRef {
  shown: Map<string, number>;
}

const shown: ShownRef = { shown: new Map() };

function wasShown(key: string): boolean {
  const t = shown.shown.get(key);
  if (!t) return false;
  // forget after 2 hours so the same slot can alert again next day if needed
  return Date.now() - t < 2 * 60 * 60 * 1000;
}

function markShown(key: string) {
  shown.shown.set(key, Date.now());
  if (shown.shown.size > 300) {
    const cutoff = Date.now() - 2 * 60 * 60 * 1000;
    for (const [k, t] of shown.shown) {
      if (t < cutoff) shown.shown.delete(k);
    }
  }
}

function playChime() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch {
    // Audio may be blocked by autoplay policies; ignore.
  }
}

export interface ReminderEngineCallbacks {
  onSnooze: (taskId: string) => void;
  onComplete: (taskId: string) => void;
}

export function startReminderEngine(
  getTasks: () => Task[] | undefined,
  getSettings: () => UserSettings | undefined,
  callbacks: ReminderEngineCallbacks,
): () => void {
  let timer: number | undefined;
  let swRegistration: ServiceWorkerRegistration | null = null;

  const showNotification = async (title: string, body: string, tag: string, taskId: string) => {
    const settings = getSettings();
    if (settings?.sound_enabled) playChime();
    if (notificationPermission() !== "granted") return;
    if (swRegistration) {
      // Route through the SW so clicks get Snooze/Complete actions.
      swRegistration.showNotification(title, {
        body,
        tag,
        data: { url: "/", taskId },
        requireInteraction: true,
        actions: [
          { action: "snooze", title: "Snooze 15 min" },
          { action: "complete", title: "Mark as Completed" },
        ],
      });
    } else if ("Notification" in window) {
      new Notification(title, { body, tag });
    }
  };

  const check = () => {
    const tasks = getTasks();
    const settings = getSettings();
    if (!tasks || !settings || settings.reminders_paused) return;
    if (notificationPermission() !== "granted") return;

    const now = Date.now();
    for (const task of tasks) {
      if (task.status === "completed") continue;
      if (!task.reminder_enabled) continue;

      if (task.snoozed_until && new Date(task.snoozed_until).getTime() > now) {
        continue;
      }

      const due = dueDateTime(task).getTime();
      const lead = (task.reminder_time ?? settings.default_reminder_time) * 60_000;
      const interval =
        (task.reminder_interval ?? settings.default_reminder_interval) * 60_000;

      if (now < due - lead) continue; // not time yet

      const overdue = isOverdue(task, new Date());
      let key: string;
      if (overdue) {
        const slot = Math.floor((now - due) / interval);
        key = `overdue:${task.id}:${slot}`;
      } else {
        key = `due:${task.id}:${task.due_date}:${task.due_time}`;
      }
      if (wasShown(key)) continue;
      markShown(key);

      const status = STATUS_LABELS[task.status];
      const title = overdue ? `Overdue: ${task.title}` : `Due now: ${task.title}`;
      const body = `Status: ${status}. ${overdue ? "This task passed its deadline." : "Deadline is here."}`;
      void showNotification(title, body, key, task.id);
    }
  };

  const start = async () => {
    swRegistration = await registerServiceWorker();
    check();
    timer = window.setInterval(check, 30_000);
  };

  void start();

  // Listen for SW notification button clicks.
  const onMessage = (event: MessageEvent) => {
    const msg = event.data;
    if (!msg) return;
    if (msg.type === "snooze-task") callbacks.onSnooze(msg.taskId);
    if (msg.type === "complete-task") callbacks.onComplete(msg.taskId);
  };
  navigator.serviceWorker?.addEventListener("message", onMessage);

  return () => {
    if (timer) clearInterval(timer);
    navigator.serviceWorker?.removeEventListener("message", onMessage);
  };
}
