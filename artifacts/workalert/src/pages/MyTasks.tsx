import { useMemo, useState } from "react";
import { useTasks, useOverdueSet, useSettings } from "@/hooks/use-tasks";
import TaskCard from "@/components/TaskCard";
import TaskForm from "@/components/TaskForm";
import TaskList from "@/components/TaskList";
import { Card, Button, Input, Select } from "@/components/ui/controls";
import type { Task, TaskStatus } from "@/lib/types";
import { Plus, Search } from "lucide-react";

type Filter = "all" | TaskStatus;

export default function MyTasks() {
  const { data: tasks, isLoading } = useTasks();
  const { data: settings } = useSettings();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [, setTick] = useState(0);

  useMemo(() => {
    const i = setInterval(() => setTick((t) => t + 1), 30_000);
    return () => clearInterval(i);
  }, []);

  const now = new Date();
  const filtered = useMemo(() => {
    const all = tasks ?? [];
    const q = search.trim().toLowerCase();
    return all.filter((t) => {
      if (filter !== "all" && t.status !== filter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        (t.description ?? "").toLowerCase().includes(q) ||
        (t.category ?? "").toLowerCase().includes(q)
      );
    });
  }, [tasks, search, filter]);

  const openEdit = (task: Task) => {
    setEditing(task);
    setFormOpen(true);
  };

  return (
    <div className="space-y-4 animate-in-soft">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">My Tasks</h1>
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

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search tasks by name, description, category…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search tasks"
          />
        </div>
        <Select
          className="sm:w-44"
          value={filter}
          onChange={(e) => setFilter(e.target.value as Filter)}
          aria-label="Filter by status"
        >
          <option value="all">All</option>
          <option value="pending">Pending</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="h-20 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          {search || filter !== "all"
            ? "No tasks match your search or filter."
            : "No tasks yet. Create your first task to get started."}
        </Card>
      ) : (
        <TaskList tasks={filtered} now={now} onEdit={openEdit} />
      )}

      <TaskForm open={formOpen} onClose={() => setFormOpen(false)} task={editing} />
    </div>
  );
}
