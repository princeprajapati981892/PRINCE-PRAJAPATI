import { useMemo, useState } from "react";
import { useTasks, useSettings, useOverdueSet, useSetStatus } from "@/hooks/use-tasks";
import TaskCard from "@/components/TaskCard";
import TaskForm from "@/components/TaskForm";
import { Card, Button } from "@/components/ui/controls";
import type { Task } from "@/lib/types";
import { isOverdue } from "@/lib/types";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { ListTodo, AlarmClock, Play, CheckCircle2, AlertTriangle, CalendarDays, Plus } from "lucide-react";

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number | string;
  icon: typeof ListTodo;
  tone: string;
}) {
  return (
    <Card className="p-4 flex items-center gap-3">
      <div className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${tone}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <div className="text-2xl font-bold leading-tight">{value}</div>
        <div className="text-xs text-muted-foreground truncate">{label}</div>
      </div>
    </Card>
  );
}

export default function Dashboard({ onNavigate }: { onNavigate: (page: string) => void }) {
  const { data: tasks, isLoading } = useTasks();
  const { data: settings } = useSettings();
  const overdueSet = useOverdueSet(tasks);
  const setStatus = useSetStatus();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [, setTick] = useState(0);

  // Re-render every 30s so relative labels stay fresh.
  useMemo(() => {
    const i = setInterval(() => setTick((t) => t + 1), 30_000);
    return () => clearInterval(i);
  }, []);

  const now = new Date();
  const stats = useMemo(() => {
    const all = tasks ?? [];
    const todayStr = now.toDateString();
    const today = all.filter(
      (t) => new Date(t.due_date.replace(/-/, "/") + " " + t.due_time).toDateString() === todayStr ||
        new Date(t.due_date).toDateString() === todayStr,
    );
    return {
      total: all.length,
      pending: all.filter((t) => t.status === "pending").length,
      inProgress: all.filter((t) => t.status === "in_progress").length,
      completed: all.filter((t) => t.status === "completed").length,
      overdue: overdueSet.size,
      today: today.filter((t) => t.status !== "completed").length,
      todayList: today,
      upcoming: all
        .filter((t) => t.status !== "completed" && !isOverdue(t, now))
        .slice(0, 5),
      recentlyCompleted: all
        .filter((t) => t.status === "completed" && t.completed_at)
        .sort(
          (a, b) =>
            new Date(b.completed_at!).getTime() - new Date(a.completed_at!).getTime(),
        )
        .slice(0, 5),
    };
  }, [tasks, overdueSet, now]);

  const chartData = [
    { name: "Pending", value: stats.pending, color: "hsl(var(--chart-2))" },
    { name: "In Progress", value: stats.inProgress, color: "hsl(var(--chart-1))" },
    { name: "Completed", value: stats.completed, color: "hsl(var(--chart-4))" },
    { name: "Overdue", value: stats.overdue, color: "hsl(var(--chart-3))" },
  ];

  const openEdit = (task: Task) => {
    setEditing(task);
    setFormOpen(true);
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Card key={i} className="h-20 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in-soft">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {new Date().toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </p>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          New Task
        </Button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <StatCard label="Total Tasks" value={stats.total} icon={ListTodo} tone="bg-accent text-accent-foreground" />
        <StatCard label="Pending" value={stats.pending} icon={AlarmClock} tone="bg-warning/15 text-warning" />
        <StatCard label="In Progress" value={stats.inProgress} icon={Play} tone="bg-primary/15 text-primary" />
        <StatCard label="Completed" value={stats.completed} icon={CheckCircle2} tone="bg-success/15 text-success" />
        <StatCard label="Overdue" value={stats.overdue} icon={AlertTriangle} tone="bg-destructive/15 text-destructive" />
        <StatCard label="Today's Work" value={stats.today} icon={CalendarDays} tone="bg-accent text-accent-foreground" />
      </div>

      {/* Chart */}
      <Card className="p-4">
        <h2 className="text-sm font-semibold mb-3">Tasks by status</h2>
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
              <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
              <Tooltip cursor={{ fill: "hsl(var(--muted))" }} contentStyle={{ borderRadius: 8 }} />
              <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                {chartData.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Today's pending work */}
      <section>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-lg font-semibold">Today's pending work</h2>
          <button className="text-sm text-primary hover:underline cursor-pointer" onClick={() => onNavigate("pending")}>
            View all
          </button>
        </div>
        {stats.todayList.filter((t) => t.status !== "completed").length === 0 ? (
          <Card className="p-6 text-sm text-muted-foreground text-center">
            Nothing due today. Enjoy the calm.
          </Card>
        ) : (
          <div className="space-y-2">
            {stats.todayList
              .filter((t) => t.status !== "completed")
              .map((task) => (
                <TaskCard key={task.id} task={task} now={now} onEdit={openEdit} />
              ))}
          </div>
        )}
      </section>

      {/* Upcoming deadlines */}
      <section>
        <h2 className="text-lg font-semibold mb-2">Upcoming deadlines</h2>
        {stats.upcoming.length === 0 ? (
          <Card className="p-6 text-sm text-muted-foreground text-center">No upcoming tasks.</Card>
        ) : (
          <div className="space-y-2">
            {stats.upcoming.map((task) => (
              <TaskCard key={task.id} task={task} now={now} onEdit={openEdit} />
            ))}
          </div>
        )}
      </section>

      {/* Recently completed */}
      <section>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-lg font-semibold">Recently completed</h2>
          <button className="text-sm text-primary hover:underline cursor-pointer" onClick={() => onNavigate("completed")}>
            View all
          </button>
        </div>
        {stats.recentlyCompleted.length === 0 ? (
          <Card className="p-6 text-sm text-muted-foreground text-center">
            Completed tasks will appear here.
          </Card>
        ) : (
          <div className="space-y-2">
            {stats.recentlyCompleted.map((task) => (
              <TaskCard key={task.id} task={task} now={now} onEdit={openEdit} />
            ))}
          </div>
        )}
      </section>

      <TaskForm open={formOpen} onClose={() => setFormOpen(false)} task={editing} />
    </div>
  );
}
