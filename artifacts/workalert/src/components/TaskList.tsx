import TaskCard from "@/components/TaskCard";
import type { Task } from "@/lib/types";

export default function TaskList({
  tasks,
  now,
  onEdit,
}: {
  tasks: Task[];
  now: Date;
  onEdit: (task: Task) => void;
}) {
  return (
    <div className="space-y-2">
      {tasks.map((task) => (
        <TaskCard key={task.id} task={task} now={now} onEdit={onEdit} />
      ))}
    </div>
  );
}
