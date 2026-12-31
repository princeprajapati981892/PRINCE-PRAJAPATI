import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey, x-cron-key",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// Fields in a Web Push VHS header set. Values are unpadded base64url.
function base64UrlToUint8Array(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

// Minimal RFC 8291 payload encryption for web push is complex; instead we
// send notifications without a payload (a "bare push"). The service worker
// fetches reminder content from the reminders endpoint on `push`, which also
// guarantees fresh task state (e.g. completed tasks are not announced).

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Verify the caller is the database cron job.
    const admin = createClient(supabaseUrl, serviceRoleKey);
    const { data: config, error: configError } = await admin
      .schema("app")
      .from("config")
      .select("cron_key")
      .eq("id", 1)
      .maybeSingle();

    if (configError || !config) {
      return jsonResponse({ error: "Configuration unavailable" }, 500);
    }

    const cronKey = req.headers.get("x-cron-key");
    if (!cronKey || cronKey !== config.cron_key) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const now = new Date();

    // Load settings + active tasks + subscriptions in one pass.
    const { data: settings, error: settingsError } = await admin
      .from("user_settings")
      .select("user_id, reminders_paused, notifications_enabled, sound_enabled");

    if (settingsError) {
      return jsonResponse({ error: settingsError.message }, 500);
    }

    const { data: tasks, error: tasksError } = await admin
      .from("tasks")
      .select(
        "id, user_id, title, status, due_date, due_time, reminder_enabled, reminder_time, reminder_interval, repeat",
      )
      .neq("status", "completed");

    if (tasksError) {
      return jsonResponse({ error: tasksError.message }, 500);
    }

    const { data: subscriptions, error: subsError } = await admin
      .from("push_subscriptions")
      .select("user_id, endpoint, p256h, auth");

    if (subsError) {
      return jsonResponse({ error: subsError.message }, 500);
    }

    const { data: recentLog, error: logError } = await admin
      .from("notification_log")
      .select("dedupe_key")
      .gte(
        "created_at",
        new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString(),
      );

    if (logError) {
      return jsonResponse({ error: logError.message }, 500);
    }

    const sentKeys = new Set((recentLog ?? []).map((r) => r.dedupe_key));
    const subsByUser = new Map<string, typeof subscriptions>();
    for (const sub of subscriptions ?? []) {
      const list = subsByUser.get(sub.user_id) ?? [];
      list.push(sub);
      subsByUser.set(sub.user_id, list);
    }
    const settingsByUser = new Map(
      (settings ?? []).map((s) => [s.user_id, s]),
    );

    // Compute which reminders are due right now.
    interface Due {
      userId: string;
      taskId: string;
      title: string;
      status: string;
      kind: "due" | "overdue";
      dedupeKey: string;
      dueAtMs: number;
    }
    const due: Due[] = [];

    for (const task of tasks ?? []) {
      if (!task.reminder_enabled) continue;
      const userSettings = settingsByUser.get(task.user_id);
      if (userSettings?.reminders_paused) continue;
      if (userSettings && !userSettings.notifications_enabled) continue;

      const [y, m, d] = task.due_date.split("-").map(Number);
      const [hh, mm] = task.due_time.split(":").map(Number);
      const dueAt = new Date(y, m - 1, d, hh, mm, 0, 0);
      const dueAtMs = dueAt.getTime();
      const elapsedMin = (now.getTime() - dueAtMs) / 60000;

      if (elapsedMin < -2) continue; // not due yet (2 min slack)

      const interval =
        task.reminder_interval ?? userSettings?.default_reminder_interval ?? 60;
      const lead = task.reminder_time ?? userSettings?.default_reminder_time ?? 30;

      if (elapsedMin < 0) {
        // Before the deadline: fire once at the lead time.
        if (elapsedMin < -lead) continue;
        const key = `due:${task.id}:${task.due_date}:${task.due_time}`;
        if (!sentKeys.has(key)) {
          due.push({
            userId: task.user_id,
            taskId: task.id,
            title: task.title,
            status: task.status,
            kind: "due",
            dedupeKey: key,
            dueAtMs,
          });
        }
        continue;
      }

      // After the deadline: repeat on the interval.
      const slot = Math.floor(elapsedMin / interval); // 0 = at deadline
      const key = `overdue:${task.id}:${slot}`;
      if (!sentKeys.has(key)) {
        due.push({
          userId: task.user_id,
          taskId: task.id,
          title: task.title,
          status: task.status,
          kind: "overdue",
          dedupeKey: key,
          dueAtMs,
        });
      }
    }

    // Log first (unique dedupe_key blocks double sends even under overlap),
    // then dispatch pushes.
    const logged: Due[] = [];
    for (const item of due) {
      const { error: insertError } = await admin
        .from("notification_log")
        .insert({
          user_id: item.userId,
          task_id: item.taskId,
          type: item.kind,
          title:
            item.kind === "due"
              ? `Due soon: ${item.title}`
              : `Overdue: ${item.title}`,
          body:
            item.kind === "due"
              ? `Task is due now (status: ${item.status.replace("_", " ")}).`
              : `Task is overdue (status: ${item.status.replace("_", " ")}). Keep going or snooze.`,
          dedupe_key: item.dedupeKey,
        });
      if (!insertError) logged.push(item);
      // Duplicate-key insert errors mean another run already sent it: skip.
    }

    // Group a user's due items into one notification each (max 5 tasks listed).
    interface Outbound {
      userId: string;
      text: string;
    }
    const byUser = new Map<string, Due[]>();
    for (const item of logged) {
      const list = byUser.get(item.userId) ?? [];
      list.push(item);
      byUser.set(item.userId, list);
    }

    const outbound: Outbound[] = [];
    for (const [userId, items] of byUser) {
      const overdue = items.filter((i) => i.kind === "overdue");
      const dueSoon = items.filter((i) => i.kind === "due");
      const parts: string[] = [];
      if (overdue.length) {
        parts.push(
          `Overdue: ${overdue
            .slice(0, 3)
            .map((i) => i.title)
            .join(", ")}${overdue.length > 3 ? ` +${overdue.length - 3} more` : ""}`,
        );
      }
      if (dueSoon.length) {
        parts.push(
          `Due now: ${dueSoon
            .slice(0, 3)
            .map((i) => i.title)
            .join(", ")}${dueSoon.length > 3 ? ` +${dueSoon.length - 3} more` : ""}`,
        );
      }
      outbound.push({ userId, text: parts.join(" | ") });
    }

    // Push to every subscription of every user with due items. Bare pushes
    // (no payload) avoid per-user encryption keys; the service worker shows
    // the notification and fetches fresh task state.
    let delivered = 0;
    let failed = 0;
    for (const item of outbound) {
      const subs = subsByUser.get(item.userId) ?? [];
      for (const sub of subs) {
        try {
          const res = await fetch(sub.endpoint, {
            method: "POST",
            headers: { "TTL": "60", "URGency": "high" },
          });
          if (res.ok || res.status === 201 || res.status === 410) {
            if (res.status === 410) {
              await admin.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
            } else {
              delivered++;
            }
          } else {
            failed++;
          }
        } catch {
          failed++;
        }
      }
    }

    return jsonResponse({
      checked: tasks?.length ?? 0,
      logged: logged.length,
      notifications: outbound.length,
      delivered,
      failed,
      at: now.toISOString(),
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Unexpected error" },
      500,
    );
  }
});
