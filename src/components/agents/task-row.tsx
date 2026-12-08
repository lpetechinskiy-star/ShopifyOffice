import type { TaskSummary } from "@/lib/data/types";
import { TASK_PRIORITY_LABEL } from "@/lib/domain/task";
import { formatRelative } from "@/lib/format";
import { TaskStatusBadge } from "@/components/common/status-badge";

export function TaskRow({ task }: { task: TaskSummary }) {
  const when = task.completedAt ?? task.startedAt ?? task.createdAt;
  return (
    <li className="flex items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13px]">{task.title}</div>
        <div className="text-[11.5px] text-muted-foreground">
          {formatRelative(when)} · приоритет {TASK_PRIORITY_LABEL[task.priority] ?? task.priority}
        </div>
      </div>
      <TaskStatusBadge status={task.status} />
    </li>
  );
}

export function TaskList({ tasks }: { tasks: TaskSummary[] }) {
  return (
    <ul className="divide-y">
      {tasks.map((t) => (
        <TaskRow key={t.id} task={t} />
      ))}
    </ul>
  );
}
