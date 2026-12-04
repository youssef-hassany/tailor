import { UserAvatar } from "@/components/app/user-avatar";
import { PriorityBadge } from "@/components/tasks/task-badges";
import type { BoardTaskView } from "@/components/tasks/types";
import { cn } from "@/lib/utils";

/**
 * The card on the board: number, title, start of the description,
 * priority, assignee and when it was created.
 */
export function TaskCardBody({ task, className }: { task: BoardTaskView; className?: string }) {
  return (
    <div
      className={cn(
        "space-y-2 rounded-lg border border-border bg-background p-3 text-left shadow-xs",
        task.status === "CANCELLED" && "opacity-60",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono text-xs text-muted-foreground">#{task.number}</span>
        <PriorityBadge priority={task.priority} />
      </div>
      <p className={cn("text-sm font-medium leading-snug", task.status === "CANCELLED" && "line-through")}>
        {task.title}
      </p>
      {task.description && (
        <p className="line-clamp-2 text-xs text-muted-foreground">{task.description}</p>
      )}
      <div className="flex items-center justify-between gap-2 pt-1">
        {task.assignedTo && task.assigneeName ? (
          <span className="flex min-w-0 items-center gap-1.5 text-xs">
            <UserAvatar name={task.assigneeName} imageUrl={task.assigneeImage} size={20} />
            <span className="truncate">{task.assigneeName}</span>
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">Unassigned</span>
        )}
        <span className="shrink-0 text-xs text-muted-foreground" title={task.createdAt.toISOString()}>
          {task.createdLabel}
        </span>
      </div>
    </div>
  );
}
