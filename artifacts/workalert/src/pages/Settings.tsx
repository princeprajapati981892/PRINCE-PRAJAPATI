import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/use-auth";
import {
  useSettings,
  useUpdateSettings,
  useTasks,
} from "@/hooks/use-tasks";
import {
  requestNotificationPermission,
  notificationPermission,
  subscribeToPush,
  unsubscribePush,
} from "@/lib/reminders";
import { Card, Button, Label, Select, Switch, Alert, Badge, Input } from "@/components/ui/controls";
import { Download, Loader2, BellRing, BellOff } from "lucide-react";
import type { Task } from "@/lib/types";
import { formatDateTime } from "@/lib/types";

const INTERVAL_OPTIONS = [
  { value: 15, label: "Every 15 minutes" },
  { value: 30, label: "Every 30 minutes" },
  { value: 60, label: "Every 1 hour" },
  { value: 120, label: "Every 2 hours" },
  { value: 240, label: "Every 4 hours" },
  { value: 1440, label: "Every day" },
];

function exportCsv(tasks: Task[]) {
  const esc = (v: unknown) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = [
    "Title", "Description", "Category", "Start date", "Due date", "Due time",
    "Priority", "Status", "Reminder enabled", "Reminder lead (min)",
    "Reminder interval (min)", "Repeat", "Notes", "Completed at", "Created at",
  ].join(",");
  const rows = tasks.map((t) =>
    [
      t.title, t.description ?? "", t.category ?? "", t.start_date ?? "",
      t.due_date, t.due_time, t.priority, t.status, t.reminder_enabled,
      t.reminder_time ?? "", t.reminder_interval ?? "", t.repeat?.type ?? "none",
      t.notes ?? "", t.completed_at ?? "", t.created_at,
    ].map(esc).join(","),
  );
  const blob = new Blob([header + "\n" + rows.join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `workalert-tasks-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function SettingsPage() {
  const { session } = useAuth();
  const { data: settings, isLoading } = useSettings();
  const { data: tasks } = useTasks();
  const updateSettings = useUpdateSettings();
  const [permission, setPermission] = useState(notificationPermission());
  const [pushOn, setPushOn] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    setPermission(notificationPermission());
  }, []);

  async function handleEnableNotifications() {
    setPushError(null);
    setActionError(null);
    const result = await requestNotificationPermission();
    setPermission(result);
  }

  async function handlePushToggle(next: boolean) {
    setPushBusy(true);
    setPushError(null);
    if (!session) {
      setPushError("You must be signed in.");
      setPushBusy(false);
      return;
    }
    const res = next
      ? await subscribeToPush(session.user.id)
      : await unsubscribePush(session.user.id);
    if (res.ok) {
      setPushOn(next);
    } else {
      setPushError(res.error ?? "Something went wrong.");
    }
    setPushBusy(false);
  }

  if (isLoading || !settings) {
    return <Card className="h-40 animate-pulse" />;
  }

  const patch = (p: Parameters<typeof updateSettings.mutate>[0]) => {
    setActionError(null);
    updateSettings.mutate(p, {
      onError: (err) => setActionError(err.message),
    });
  };

  return (
    <div className="space-y-4 animate-in-soft">
      <h1 className="text-2xl font-bold tracking-tight">Settings</h1>

      {actionError && (
        <Alert variant="destructive">
          <span>{actionError}</span>
        </Alert>
      )}

      {/* Notifications */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center gap-2">
          <BellRing className="h-4 w-4 text-primary" />
          <h2 className="font-semibold">Notifications &amp; reminders</h2>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium">Browser permission</div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {permission === "granted" && "Allowed — reminders can appear."}
              {permission === "denied" && "Blocked — allow notifications in your browser settings to receive reminders."}
              {permission === "default" && "Not asked yet — enable to receive reminders."}
              {permission === "unsupported" && "This browser does not support notifications."}
            </p>
          </div>
          {permission === "granted" ? (
            <Badge tone="success">Granted</Badge>
          ) : permission === "denied" ? (
            <Badge tone="destructive">Blocked</Badge>
          ) : (
            <Button size="sm" onClick={handleEnableNotifications} disabled={permission === "unsupported"}>
              Enable
            </Button>
          )}
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium">Push when app is closed</div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Server-sent reminders that reach this device even when the website is not open (browser support required).
            </p>
          </div>
          <Switch
            checked={pushOn}
            onCheckedChange={handlePushToggle}
            disabled={pushBusy || permission !== "granted"}
            aria-label="Toggle push notifications"
          />
        </div>
        {pushBusy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        {pushError && (
          <Alert variant="destructive">
            <span>{pushError}</span>
          </Alert>
        )}

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium">Pause all reminders</div>
            <p className="text-xs text-muted-foreground mt-0.5">Temporarily silence every reminder.</p>
          </div>
          <Switch
            checked={settings.reminders_paused}
            onCheckedChange={(v) => patch({ reminders_paused: v })}
            aria-label="Pause all reminders"
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium">Sound</div>
            <p className="text-xs text-muted-foreground mt-0.5">Play a chime with reminders.</p>
          </div>
          <Switch
            checked={settings.sound_enabled}
            onCheckedChange={(v) => patch({ sound_enabled: v })}
            aria-label="Toggle sound"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="set-reminder-time">Default reminder lead (minutes before due)</Label>
            <Input
              id="set-reminder-time"
              type="number"
              min={0}
              value={settings.default_reminder_time}
              onChange={(e) =>
                patch({ default_reminder_time: Math.max(0, Number(e.target.value) || 0) })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="set-reminder-interval">Default repeat interval</Label>
            <Select
              id="set-reminder-interval"
              value={String(settings.default_reminder_interval)}
              onChange={(e) => patch({ default_reminder_interval: Number(e.target.value) })}
            >
              {INTERVAL_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      {/* Appearance */}
      <Card className="p-5 space-y-4">
        <h2 className="font-semibold">Appearance</h2>
        <div className="space-y-1.5 sm:max-w-xs">
          <Label htmlFor="set-theme">Theme</Label>
          <Select
            id="set-theme"
            value={settings.theme}
            onChange={(e) => patch({ theme: e.target.value as "light" | "dark" | "system" })}
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </Select>
        </div>
      </Card>

      {/* Data */}
      <Card className="p-5 space-y-4">
        <h2 className="font-semibold">Data</h2>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium">Export tasks to CSV</div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {tasks ? `${tasks.length} task${tasks.length === 1 ? "" : "s"} will be exported.` : "Loading tasks…"}
            </p>
          </div>
          <Button variant="outline" onClick={() => tasks && exportCsv(tasks)} disabled={!tasks?.length}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </Card>

      {/* Account */}
      <Card className="p-5 space-y-3">
        <h2 className="font-semibold">Account</h2>
        <div className="text-sm text-muted-foreground">
          Signed in as{" "}
          <span className="text-foreground font-medium">{session?.user.email ?? "unknown"}</span>
        </div>
        <div className="text-xs text-muted-foreground">
          Member since {session?.user.created_at ? formatDateTime(new Date(session.user.created_at)) : "—"}
        </div>
        <Button variant="outline" onClick={() => void supabase.auth.signOut()}>
          Sign out
        </Button>
      </Card>
    </div>
  );
}
