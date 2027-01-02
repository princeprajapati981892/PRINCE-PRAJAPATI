import type { Task } from "@/lib/types";
import { formatDueLabel, isOverdue, STATUS_LABELS, PRIORITY_LABELS } from "@/lib/types";
import { Button, Badge } from "@/components/ui/controls";
import { useSetStatus, useSnooze } from "@/hooks/use-tasks";
import {
  CheckCircle2,
  Clock,
  MoreHorizontal,
  Pencil,
  Snooze,
  Play,
} from "lucide-react";
import { useState } from "react";

interface Props {
  task: Task;
  now: Date;
  onEdit: (task: Task) => void;
  showActions?: boolean;
}

export default function TaskCard({ task, now, onEdit, showActions = true }: Props) {
  const setStatus = useSetStatus();
  const snooze = useSnooze();
  const [menuOpen, setMenuOpen] = useState(false);

  const overdue = isOverdue(task, now);
  const isCompleted = task.status === "completed";

  return (
    <div
      className={`rounded-xl bg-card border p-4 shadow-sm transition-colors ${
        overdue ? "border-destructive/40" : "border-card-border"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3
              className={`font-medium truncate ${
                isCompleted ? "line-through text-muted-foreground" : ""
              }`}
            >
              {task.title}
            </h3>
            {overdue && <Badge tone="destructive">Overdue</Badge>}
            {!overdue && !isCompleted && task.status === "in_progress" && (
              <Badge tone="primary">In Progress</Badge>
            )}
          </div>
          {task.description && (
            <p className="text-sm text-muted-foreground mt-0.5 line-clamp-2">
              {task.description}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {formatDueLabel(task, now)}
            </span>
            <span>{PRIORITY_LABELS[task.priority]} priority</span>
            {task.category && <span>{task.category}</span>}
            {task.reminder_enabled && task.reminder_interval && (
              <span>Reminds every {task.reminder_interval} min</span>
            )}
            {task.snoozed_until && new Date(task.snoozed_until) > now && (
              <span>Snoozed until {formatDueLabel({ ...task, due_date: task.snoozed_until.slice(0, 10), due_time: task.snoozed_until.slice(11, 16) }, now)}</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!isCompleted && showActions && (
            <>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Mark as Completed"
                title="Mark as Completed"
                disabled={setStatus.isPending}
                onClick={() => setStatus.mutate({ id: task.id, status: "completed" })}
              >
                <CheckCircle2 className="h-4 w-4 text-success" />
              </Button>
              {task.status === "pending" && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Start working (In Progress)"
                  title="Start working"
                  disabled={setStatus.isPending}
                  onClick={() => setStatus.mutate({ id: task.id, status: "in_progress" })}
                >
                  <Play className="h-4 w-4 text-primary" />
                </Button>
              )}
              {overdue && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Snooze 15 minutes"
                  title="Snooze 15 min"
                  disabled={snooze.isPending}
                  onClick={() => snooze.mutate({ id: task.id, minutes: 15 })}
                >
                  <Snooze className="h-4 w-4 text-warning" />
                </Button>
              )}
            </>
          )}
          {isCompleted && showActions && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Reopen task"
              title="Reopen"
              disabled={setStatus.isPending}
              onClick={() => setStatus.mutate({ id: task.id, status: "pending" })}
            >
              <Clock className="h-4 w-4" />
            </Button>
          )}
          <Button variant="ghost" size="icon" aria-label="Edit task" onClick={() => onEdit(task)}>
            <Pencil className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {menuOpen && <div>{/* reserved for future actions */}</div>}
      {task.notes && (
        <p className="mt-3 border-t border-border pt-2 text-xs text-muted-foreground whitespace-pre-wrap">
          {task.notes}
        </p>
      )}
    </div>
  );
}
