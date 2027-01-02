import { useMemo, useState } from "react";
import { useTasks, useNotificationLog, useOverdueSet } from "@/hooks/use-tasks";
import { Card, Badge } from "@/components/ui/controls";
import type { Task } from "@/lib/types";
import { formatDateTime } from "@/lib/types";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/controls";

function dayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export default function DailyReports() {
  const { data: tasks, isLoading } = useTasks();
  const { data: notifications } = useNotificationLog(100);
  const overdueSet = useOverdueSet(tasks);
  const [offset, setOffset] = useState(0); // 0 = today, -1 = yesterday…

  const day = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return d;
  }, [offset]);

  const report = useMemo(() => {
    const all = tasks ?? [];
    const key = dayKey(day);
    const dueToday = all.filter((t) => t.due_date === key);
    const completedToday = all.filter(
      (t) => t.completed_at && dayKey(new Date(t.completed_at)) === key,
    );
    const missedToday = dueToday.filter(
      (t) => t.status !== "completed" && new Date(`${t.due_date}T${t.due_time}`).getTime() < day.getTime() + 24 * 3600 * 1000 &&
        new Date(`${t.due_date}T${t.due_time}`).getTime() < Date.now(),
    );
    const dayEnd = new Date(day);
    dayEnd.setHours(23, 59, 59, 999);
    const overdueAtDayEnd = missedToday.length;

    return {
      dueToday,
      completedToday,
      missedToday,
      overdueAtDayEnd,
      notificationsToday: (notifications ?? []).filter(
        (n) => dayKey(new Date(n.created_at)) === key,
      ),
    };
  }, [tasks, notifications, day]);

  const rows: {
    label: string;
    task: Task;
    detail: string;
    tone: "success" | "warning" | "destructive" | "neutral";
  }[] = [
    ...report.completedToday.map((t) => ({
      label: "Completed",
      task: t,
      detail: `at ${formatDateTime(new Date(t.completed_at!))}`,
      tone: "success" as const,
    })),
    ...report.missedToday.map((t) => ({
      label: "Missed deadline",
      task: t,
      detail: `was due ${t.due_date} ${t.due_time}`,
      tone: "destructive" as const,
    })),
    ...report.dueToday
      .filter((t) => t.status !== "completed" && !report.missedToday.includes(t))
      .map((t) => ({
        label: "Still open",
        task: t,
        detail: `due ${t.due_date} ${t.due_time} · ${t.status.replace("_", " ")}`,
        tone: "warning" as const,
      })),
  ];

  const dateLabel = day.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="space-y-4 animate-in-soft">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Daily Reports</h1>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" aria-label="Previous day" onClick={() => setOffset((o) => o - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" aria-label="Next day" disabled={offset >= 0} onClick={() => setOffset((o) => Math.min(0, o + 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <p className="text-sm text-muted-foreground -mt-2">{dateLabel}</p>

      <div className="grid grid-cols-3 gap-3">
        <Card className="p-4 text-center">
          <div className="text-2xl font-bold text-success">{report.completedToday.length}</div>
          <div className="text-xs text-muted-foreground">Completed</div>
        </Card>
        <Card className="p-4 text-center">
          <div className="text-2xl font-bold text-destructive">{report.missedToday.length}</div>
          <div className="text-xs text-muted-foreground">Missed deadlines</div>
        </Card>
        <Card className="p-4 text-center">
          <div className="text-2xl font-bold text-warning">{report.notificationsToday.length}</div>
          <div className="text-xs text-muted-foreground">Reminders sent</div>
        </Card>
      </div>

      <Card className="divide-y divide-border">
        {isLoading ? (
          <div className="p-6 text-sm text-muted-foreground">Loading…</div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">
            No activity recorded for this day.
          </div>
        ) : (
          rows.map((row, i) => (
            <div key={`${row.task.id}-${i}`} className="p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-medium truncate">{row.task.title}</div>
                <div className="text-xs text-muted-foreground">{row.detail}</div>
              </div>
              <Badge tone={row.tone}>{row.label}</Badge>
            </div>
          ))
        )}
      </Card>
    </div>
  );
}
