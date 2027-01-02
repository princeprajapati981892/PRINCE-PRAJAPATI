export type TaskStatus = "pending" | "in_progress" | "completed";
export type TaskPriority = "high" | "medium" | "low";
export type RepeatType = "none" | "daily" | "weekly" | "monthly" | "custom";

export interface RepeatRule {
  type: RepeatType;
  everyNDays?: number;
}

export interface Task {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  category: string | null;
  start_date: string | null;
  due_date: string;
  due_time: string;
  due_at: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  reminder_enabled: boolean;
  reminder_time: number | null;
  reminder_interval: number | null;
  repeat: RepeatRule;
  notes: string | null;
  completed_at: string | null;
  snoozed_until: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskInput {
  title: string;
  description: string | null;
  category: string | null;
  start_date: string | null;
  due_date: string;
  due_time: string;
  due_at: string;
  priority: TaskPriority;
  status: TaskStatus;
  reminder_enabled: boolean;
  reminder_time: number | null;
  reminder_interval: number | null;
  repeat: RepeatRule;
  notes: string | null;
}

export interface UserSettings {
  id: string;
  user_id: string;
  reminders_paused: boolean;
  default_reminder_time: number;
  default_reminder_interval: number;
  theme: "light" | "dark" | "system";
  sound_enabled: boolean;
  notifications_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface NotificationEntry {
  id: string;
  user_id: string;
  task_id: string | null;
  type: "reminder" | "due" | "overdue" | "completed" | "snoozed" | "system";
  title: string;
  body: string;
  dedupe_key: string;
  created_at: string;
}

/** Combine due_date + due_time into a local Date. */
export function dueDateTime(task: Task): Date {
  const [y, m, d] = task.due_date.split("-").map(Number);
  const [hh, mm] = task.due_time.split(":").map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

/** Overdue = deadline passed and not completed. */
export function isOverdue(task: Task, now: Date = new Date()): boolean {
  if (task.status === "completed") return false;
  return dueDateTime(task).getTime() < now.getTime();
}

export function formatDateTime(date: Date): string {
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDueLabel(task: Task, now: Date = new Date()): string {
  const due = dueDateTime(task);
  const diffMs = due.getTime() - now.getTime();
  const overdue = diffMs < 0 && task.status !== "completed";
  const mins = Math.round(Math.abs(diffMs) / 60000);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);

  let rel: string;
  if (mins < 1) rel = "just now";
  else if (mins < 60) rel = `${mins} min`;
  else if (hours < 24) rel = `${hours} hr${hours > 1 ? "s" : ""}`;
  else rel = `${days} day${days > 1 ? "s" : ""}`;

  const when = due.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  if (task.status === "completed") return when;
  if (overdue) return `${when} · ${rel} overdue`;
  return `${when} · in ${rel}`;
}

export const STATUS_LABELS: Record<TaskStatus, string> = {
  pending: "Pending",
  in_progress: "In Progress",
  completed: "Completed",
};

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};
