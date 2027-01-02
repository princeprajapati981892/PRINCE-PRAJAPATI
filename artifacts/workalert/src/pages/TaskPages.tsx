import { useState } from "react";
import { useTasks, useOverdueSet } from "@/hooks/use-tasks";
import TaskList from "@/components/TaskList";
import TaskForm from "@/components/TaskForm";
import { Card } from "@/components/ui/controls";
import type { Task } from "@/lib/types";

function useNow() {
  const [, setTick] = useState(0);
  setInterval(() => setTick((t) => t + 1), 30_000);
  return new Date();
}

export function PendingTasks() {
  const { data: tasks, isLoading } = useTasks();
  const [editing, setEditing] = useState<Task | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const now = useNow();

  const pending = (tasks ?? []).filter((t) => t.status === "pending");

  return (
    <div className="space-y-4 animate-in-soft">
      <h1 className="text-2xl font-bold tracking-tight">Pending Tasks</h1>
      {isLoading ? (
        <Card className="h-24 animate-pulse" />
      ) : pending.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          No pending tasks right now.
        </Card>
      ) : (
        <TaskList
          tasks={pending}
          now={now}
          onEdit={(t) => {
            setEditing(t);
            setFormOpen(true);
          }}
        />
      )}
      <TaskForm open={formOpen} onClose={() => setFormOpen(false)} task={editing} />
    </div>
  );
}

export function OverdueTasks() {
  const { data: tasks, isLoading } = useTasks();
  const overdueSet = useOverdueSet(tasks);
  const [editing, setEditing] = useState<Task | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const now = useNow();

  const overdue = (tasks ?? []).filter((t) => overdueSet.has(t.id));

  return (
    <div className="space-y-4 animate-in-soft">
      <h1 className="text-2xl font-bold tracking-tight">Overdue Tasks</h1>
      {isLoading ? (
        <Card className="h-24 animate-pulse" />
      ) : overdue.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          Nothing is overdue. Good standing.
        </Card>
      ) : (
        <TaskList
          tasks={overdue}
          now={now}
          onEdit={(t) => {
            setEditing(t);
            setFormOpen(true);
          }}
        />
      )}
      <TaskForm open={formOpen} onClose={() => setFormOpen(false)} task={editing} />
    </div>
  );
}

export function CompletedTasks() {
  const { data: tasks, isLoading } = useTasks();
  const [editing, setEditing] = useState<Task | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const now = useNow();

  const completed = (tasks ?? [])
    .filter((t) => t.status === "completed")
    .sort(
      (a, b) =>
        new Date(b.completed_at ?? 0).getTime() - new Date(a.completed_at ?? 0).getTime(),
    );

  return (
    <div className="space-y-4 animate-in-soft">
      <h1 className="text-2xl font-bold tracking-tight">Completed Tasks</h1>
      {isLoading ? (
        <Card className="h-24 animate-pulse" />
      ) : completed.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          Completed tasks will show up here with their completion time.
        </Card>
      ) : (
        <TaskList
          tasks={completed}
          now={now}
          onEdit={(t) => {
            setEditing(t);
            setFormOpen(true);
          }}
        />
      )}
      <TaskForm open={formOpen} onClose={() => setFormOpen(false)} task={editing} />
    </div>
  );
}
