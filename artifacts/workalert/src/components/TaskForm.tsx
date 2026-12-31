import { useEffect, useState, type FormEvent } from "react";
import type { Task, TaskInput, TaskPriority, RepeatType } from "@/lib/types";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import {
  Input,
  Textarea,
  Label,
  Select,
  Switch,
  Alert,
} from "@/components/ui/controls";
import { Loader2, Trash2 } from "lucide-react";
import { useCreateTask, useUpdateTask, useDeleteTask, useSettings } from "@/hooks/use-tasks";

const INTERVAL_OPTIONS = [
  { value: 15, label: "Every 15 minutes" },
  { value: 30, label: "Every 30 minutes" },
  { value: 60, label: "Every 1 hour" },
  { value: 120, label: "Every 2 hours" },
  { value: 240, label: "Every 4 hours" },
  { value: 1440, label: "Every day" },
];

interface Props {
  open: boolean;
  onClose: () => void;
  task?: Task | null;
}

function todayStr(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function TaskForm({ open, onClose, task }: Props) {
  const { data: settings } = useSettings();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [startDate, setStartDate] = useState("");
  const [dueDate, setDueDate] = useState(todayStr());
  const [dueTime, setDueTime] = useState("09:00");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderLead, setReminderLead] = useState<number | "">("");
  const [reminderInterval, setReminderInterval] = useState<number | "custom">(
    settings?.default_reminder_interval ?? 60,
  );
  const [customInterval, setCustomInterval] = useState("");
  const [repeatType, setRepeatType] = useState<RepeatType>("none");
  const [customDays, setCustomDays] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Sync form state when opening for a task (or blank for a new one).
  useEffect(() => {
    if (!open) return;
    setError(null);
    if (task) {
      setTitle(task.title);
      setDescription(task.description ?? "");
      setCategory(task.category ?? "");
      setStartDate(task.start_date ?? "");
      setDueDate(task.due_date);
      setDueTime(task.due_time);
      setPriority(task.priority);
      setReminderEnabled(task.reminder_enabled);
      setReminderLead(task.reminder_time ?? "");
      const interval = task.reminder_interval;
      const preset = INTERVAL_OPTIONS.find((o) => o.value === interval);
      setReminderInterval(preset ? interval : interval ? "custom" : "custom");
      setCustomInterval(interval && !preset ? String(interval) : "");
      setRepeatType(task.repeat?.type ?? "none");
      setCustomDays(
        task.repeat?.type === "custom" && task.repeat.everyNDays
          ? String(task.repeat.everyNDays)
          : "",
      );
      setNotes(task.notes ?? "");
    } else {
      setTitle("");
      setDescription("");
      setCategory("");
      setStartDate("");
      setDueDate(todayStr());
      setDueTime("09:00");
      setPriority("medium");
      setReminderEnabled(true);
      setReminderLead("");
      setReminderInterval(settings?.default_reminder_interval ?? 60);
      setCustomInterval("");
      setRepeatType("none");
      setCustomDays("");
      setNotes("");
    }
  }, [open, task, settings?.default_reminder_interval]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError("Task title is required.");
      return;
    }
    if (!dueDate) {
      setError("Due date is required.");
      return;
    }
    const intervalValue =
      reminderInterval === "custom"
        ? Number(customInterval)
        : Number(reminderInterval);
    if (reminderEnabled && (!intervalValue || intervalValue < 1)) {
      setError("Custom reminder interval must be at least 1 minute.");
      return;
    }
    if (repeatType === "custom") {
      const n = Number(customDays);
      if (!n || n < 1) {
        setError("Custom repeat must be at least 1 day.");
        return;
      }
    }

    const input: TaskInput = {
      title: title.trim(),
      description: description.trim() || null,
      category: category.trim() || null,
      start_date: startDate || null,
      due_date: dueDate,
      due_time: dueTime,
      priority,
      status: task?.status ?? "pending",
      reminder_enabled: reminderEnabled,
      reminder_time: reminderLead === "" ? null : Number(reminderLead),
      reminder_interval: reminderEnabled ? intervalValue : null,
      repeat:
        repeatType === "custom"
          ? { type: "custom", everyNDays: Number(customDays) }
          : { type: repeatType },
      notes: notes.trim() || null,
    };

    try {
      if (task) {
        await updateTask.mutateAsync({ id: task.id, patch: input });
      } else {
        await createTask.mutateAsync(input);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the task.");
    }
  }

  async function handleDelete() {
    if (!task) return;
    try {
      await deleteTask.mutateAsync(task.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the task.");
    }
  }

  const busy = createTask.isPending || updateTask.isPending;

  return (
    <Modal open={open} onClose={onClose} title={task ? "Edit Task" : "New Task"} wide>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="task-title">Task title *</Label>
          <Input
            id="task-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What needs to be done?"
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="task-desc">Description</Label>
          <Textarea
            id="task-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional details"
            rows={2}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="task-category">Category</Label>
            <Input
              id="task-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. Work, Personal"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="task-priority">Priority</Label>
            <Select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="task-start">Start date</Label>
            <Input
              id="task-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="task-due">Due date *</Label>
            <Input
              id="task-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="task-due-time">Due time *</Label>
            <Input
              id="task-due-time"
              type="time"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="rounded-lg border border-border p-4 space-y-4 bg-muted/30">
          <div className="flex items-center justify-between gap-3">
            <div>
              <Label htmlFor="task-reminder">Reminders</Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                Get notified before the deadline and while overdue.
              </p>
            </div>
            <Switch
              id="task-reminder"
              checked={reminderEnabled}
              onCheckedChange={setReminderEnabled}
            />
          </div>

          {reminderEnabled && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="task-reminder-lead">Remind me before due (minutes)</Label>
                <Input
                  id="task-reminder-lead"
                  type="number"
                  min={0}
                  value={reminderLead}
                  onChange={(e) => setReminderLead(e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder={String(settings?.default_reminder_time ?? 30)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="task-reminder-interval">Repeat reminder</Label>
                <Select
                  id="task-reminder-interval"
                  value={String(reminderInterval)}
                  onChange={(e) => {
                    const v = e.target.value;
                    setReminderInterval(v === "custom" ? "custom" : Number(v));
                  }}
                >
                  {INTERVAL_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                  <option value="custom">Custom interval…</option>
                </Select>
                {reminderInterval === "custom" && (
                  <Input
                    className="mt-2"
                    type="number"
                    min={1}
                    value={customInterval}
                    onChange={(e) => setCustomInterval(e.target.value)}
                    placeholder="Interval in minutes"
                  />
                )}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="task-repeat">Repeat task</Label>
            <Select
              id="task-repeat"
              value={repeatType}
              onChange={(e) => setRepeatType(e.target.value as RepeatType)}
            >
              <option value="none">Does not repeat</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="custom">Custom…</option>
            </Select>
            {repeatType === "custom" && (
              <Input
                className="mt-2"
                type="number"
                min={1}
                value={customDays}
                onChange={(e) => setCustomDays(e.target.value)}
                placeholder="Every N days"
              />
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="task-notes">Notes</Label>
            <Textarea
              id="task-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Anything else to remember"
              rows={2}
            />
          </div>
        </div>

        {error && (
          <Alert variant="destructive">
            <span>{error}</span>
          </Alert>
        )}

        <div className="flex items-center justify-between gap-3 pt-2">
          {task ? (
            <Button
              type="button"
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteTask.isPending}
            >
              {deleteTask.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              Delete
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {task ? "Save changes" : "Create task"}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
