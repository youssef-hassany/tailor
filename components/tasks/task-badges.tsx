import { ArrowDown, ArrowUp, ChevronsUp, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { PRIORITY_LABELS, STATUS_LABELS, type TaskPriority, type TaskStatus } from "@/lib/tasks/rules";

const PRIORITY_STYLE: Record<TaskPriority, { className: string; Icon: typeof Minus }> = {
  LOW: { className: "bg-muted text-muted-foreground", Icon: ArrowDown },
  MEDIUM: { className: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300", Icon: Minus },
  HIGH: { className: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300", Icon: ArrowUp },
  URGENT: { className: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300", Icon: ChevronsUp },
};

/** Priority as a colored pill with an arrow, e.g. "↑ High". */
export function PriorityBadge({ priority, className }: { priority: TaskPriority; className?: string }) {
  const { className: style, Icon } = PRIORITY_STYLE[priority];
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1 rounded-md px-1.5 text-xs font-medium",
        style,
        className,
      )}
    >
      <Icon className="size-3" aria-hidden="true" />
      {PRIORITY_LABELS[priority]}
    </span>
  );
}

const STATUS_DOT: Record<TaskStatus, string> = {
  TODO: "bg-muted-foreground/50",
  ASSIGNED: "bg-sky-500",
  IN_PROGRESS: "bg-amber-500",
  IN_REVIEW: "bg-violet-500",
  TESTING: "bg-teal-500",
  DONE: "bg-emerald-500",
  CANCELLED: "bg-muted-foreground/30",
};

/** A small colored dot for a status (column headers, details). */
export function StatusDot({ status }: { status: TaskStatus }) {
  return <span className={cn("inline-block size-2 shrink-0 rounded-full", STATUS_DOT[status])} aria-hidden="true" />;
}

export function StatusLabel({ status }: { status: TaskStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <StatusDot status={status} />
      {STATUS_LABELS[status]}
    </span>
  );
}
