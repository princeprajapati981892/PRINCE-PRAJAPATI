import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey, x-cron-key",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(url, key);

    // Which caller?
    const cronKey = req.headers.get("x-cron-key");
    const authHeader = req.headers.get("Authorization") ?? "";

    if (req.method === "GET") {
      // Public bootstrap config: publishable (anon) key + VAPID public key.
      // Both are public by design; data access stays protected by RLS.
      const { data: cfg } = await admin
        .schema("app")
        .from("config")
        .select("vapid_public_key")
        .eq("id", 1)
        .maybeSingle();

      if (new URL(req.url).searchParams.has("config")) {
        return json({
          vapidPublicKey: cfg?.vapid_public_key ?? null,
          publishableKey: Deno.env.get("SUPABASE_ANON_KEY") ?? null,
        });
      }

      // Otherwise: called by the service worker (bare push): return current reminders.
      const tasksOut: { title: string; body: string; tag: string; taskId: string }[] = [];
      const { data: tasks, error } = await admin
        .from("tasks")
        .select("id, title, status, due_at, reminder_interval, snoozed_until")
        .eq("status", "pending")
        .order("due_at", { ascending: true })
        .limit(25);
      if (error) return json({ error: error.message }, 500);

      const now = Date.now();
      for (const t of tasks ?? []) {
        if (!t.due_at) continue;
        if (t.snoozed_until && new Date(t.snoozed_until).getTime() > now) continue;
        const dueMs = new Date(t.due_at).getTime();
        const late = now - dueMs;
        if (late < -60_000) continue; // not due yet
        const interval = (t.reminder_interval ?? 60) * 60_000;
        const slot = late <= 0 ? "due" : `overdue-${Math.floor(late / interval)}`;
        tasksOut.push({
          title: late <= 0 ? `Due now: ${t.title}` : `Overdue: ${t.title}`,
          body: `Status: ${String(t.status).replace("_", " ")}.`,
          tag: `${t.id}:${slot}`,
          taskId: t.id,
        });
      }
      return json({ tasks: tasksOut });
    }

    // POST: cron-triggered run. Verify the secret key.
    const { data: config, error: cfgError } = await admin
      .schema("app")
      .from("config")
      .select("cron_key, vapid_public_key")
      .eq("id", 1)
      .maybeSingle();
    if (cfgError || !config) return json({ error: "Config unavailable" }, 500);
    if (!cronKey || cronKey !== config.cron_key) {
      return json({ error: "Unauthorized" }, 401);
    }

    // Gather candidate tasks.
    const { data: tasks, error: taskError } = await admin
      .from("tasks")
      .select("id, user_id, title, status, due_at, reminder_interval, reminder_time, snoozed_until")
      .neq("status", "completed")
      .not("due_at", "is", null)
      .order("due_at", { ascending: true })
      .limit(500);
    if (taskError) return json({ error: taskError.message }, 500);

    const { data: settingsRows, error: settingsError } = await admin
      .from("user_settings")
      .select("user_id, reminders_paused, notifications_enabled");
    if (settingsError) return json({ error: settingsError.message }, 500);
    const settingsByUser = new Map((settingsRows ?? []).map((s) => [s.user_id, s]));

    const { data: recentLog, error: logError } = await admin
      .from("notification_log")
      .select("dedupe_key")
      .gte("created_at", new Date(Date.now() - 24 * 3600_000).toISOString());
    if (logError) return json({ error: logError.message }, 500);
    const sentKeys = new Set((recentLog ?? []).map((r) => r.dedupe_key));

    interface Due {
      userId: string;
      taskId: string;
      title: string;
      status: string;
      kind: "due" | "overdue";
      dedupeKey: string;
    }
    const due: Due[] = [];
    const now = Date.now();

    for (const t of tasks ?? []) {
      if (!t.reminder_time && t.reminder_time !== 0) continue; // no pre-reminder configured? still allow overdue reminders
      const userSettings = settingsByUser.get(t.user_id);
      if (userSettings?.reminders_paused) continue;
      if (userSettings && !userSettings.notifications_enabled) continue;
      if (t.snoozed_until && new Date(t.snoozed_until).getTime() > now) continue;

      const dueMs = new Date(t.due_at!).getTime();
      const elapsedMin = (now - dueMs) / 60_000;

      if (elapsedMin < 0) {
        const lead = t.reminder_time ?? userSettings?.default_reminder_time ?? 30;
        if (elapsedMin < -lead) continue;
        const k = `due:${t.id}:${t.due_at}`;
        if (!sentKeys.has(k)) {
          due.push({ userId: t.user_id, taskId: t.id, title: t.title, status: t.status, kind: "due", dedupeKey: k });
        }
      } else {
        const interval = t.reminder_interval ?? userSettings?.default_reminder_interval ?? 60;
        const slot = Math.floor(elapsedMin / interval);
        const k = `overdue:${t.id}:${slot}`;
        if (!sentKeys.has(k)) {
          due.push({ userId: t.user_id, taskId: t.id, title: t.title, status: t.status, kind: "overdue", dedupeKey: k });
        }
      }
    }

    // Log first: the unique dedupe_key blocks double sends under overlap.
    const logged: Due[] = [];
    for (const item of due) {
      const { error: insError } = await admin.from("notification_log").insert({
        user_id: item.userId,
        task_id: item.taskId,
        type: item.kind,
        title: item.kind === "due" ? `Due soon: ${item.title}` : `Overdue: ${item.title}`,
        body: `Task status: ${item.status.replace("_", " ")}.`,
        dedupe_key: item.dedupeKey,
      });
      if (!insError) logged.push(item);
    }

    // Deliver pushes per user (grouped).
    const byUser = new Map<string, Due[]>();
    for (const item of logged) {
      const list = byUser.get(item.userId) ?? [];
      list.push(item);
      byUser.set(item.userId, list);
    }

    const { data: subs, error: subError } = await admin
      .from("push_subscriptions")
      .select("user_id, endpoint, p256h, auth");
    if (subError) return json({ error: subError.message }, 500);

    let delivered = 0;
    let failed = 0;
    for (const [userId, items] of byUser) {
      const userSubs = (subs ?? []).filter((s) => s.user_id === userId);
      if (userSubs.length === 0) continue;
      // Bare push: no payload, SW fetches fresh state on receive.
      for (const sub of userSubs) {
        try {
          const res = await fetch(sub.endpoint, { method: "POST", headers: { TTL: "60", Urgency: "high" } });
          if (res.status === 410 || res.status === 404) {
            await admin.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
          } else if (res.ok || res.status === 201) {
            delivered++;
          } else {
            failed++;
          }
        } catch {
          failed++;
        }
      }
    }

    return json({
      checked: tasks?.length ?? 0,
      reminders: logged.length,
      users: byUser.size,
      delivered,
      failed,
      at: new Date().toISOString(),
    });
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : "Unexpected error" },
      500,
    );
  }
});
