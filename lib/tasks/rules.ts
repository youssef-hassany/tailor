import { type GroupRole, hasRole } from "@/lib/groups/rules";

// Pure task rules (D9, D10, D12, D27-D30). No database or framework imports.
// lib/tasks/service.ts applies them inside transactions.

// Board order (must match the task_status enum).
export const TASK_STATUSES = [
  "TODO",
  "ASSIGNED",
  "IN_PROGRESS",
  "IN_REVIEW",
  "TESTING",
  "DONE",
  "CANCELLED",
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: "To do",
  ASSIGNED: "Assigned",
  IN_PROGRESS: "In progress",
  IN_REVIEW: "In review",
  TESTING: "Testing",
  DONE: "Done",
  CANCELLED: "Cancelled",
};

// Lowest to highest (must match the task_priority enum).
export const TASK_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};

/** Finished tasks: they keep their assignee as work history. */
export const isFinished = (status: TaskStatus) => status === "DONE" || status === "CANCELLED";

/** Statuses that don't need an assignee (D29). */
const UNASSIGNED_OK: ReadonlySet<TaskStatus> = new Set(["TODO", "CANCELLED"]);

type Actor = { userId: string; role: GroupRole };
type TaskRef = { createdBy: string | null; assignedTo: string | null; status: TaskStatus };

/** D9: admins and owners always; members when the group allows it. */
export function canCreateTask(role: GroupRole, membersCanCreateTasks: boolean): boolean {
  return hasRole(role, "ADMIN") || membersCanCreateTasks;
}

/** D30: the creator, admins and owners edit. */
export function canEditTask(actor: Actor, task: Pick<TaskRef, "createdBy">): boolean {
  return hasRole(actor.role, "ADMIN") || task.createdBy === actor.userId;
}

/** D30: only admins and owners delete; everyone else uses Cancelled. */
export const canDeleteTask = (role: GroupRole) => hasRole(role, "ADMIN");

/** D29: the assignee, admins and owners change status (including by dragging). */
export function canChangeStatus(actor: Actor, task: Pick<TaskRef, "assignedTo">): boolean {
  return hasRole(actor.role, "ADMIN") || task.assignedTo === actor.userId;
}

/**
 * D28: why `actor` may not set the assignee to `assigneeId` (null = unassign),
 * or null if allowed. Admins and owners assign anyone; a member may take an
 * unassigned task for themself, or give back a task assigned to them.
 * Whether the assignee is an active member is checked by the service.
 */
export function assignError(
  actor: Actor,
  task: Pick<TaskRef, "assignedTo" | "status">,
  assigneeId: string | null,
): string | null {
  if (hasRole(actor.role, "ADMIN")) return null;
  if (assigneeId === actor.userId) {
    if (task.assignedTo !== null) return "Someone else is on this task. Ask an admin to reassign it.";
    return isFinished(task.status) ? "This task is already closed." : null;
  }
  if (assigneeId === null && task.assignedTo === actor.userId) return null;
  return "Only admins and owners can assign tasks to other people.";
}

/** D29: why a task can't move to `next`, or null if it can. */
export function statusError(task: Pick<TaskRef, "assignedTo">, next: TaskStatus): string | null {
  if (!task.assignedTo && !UNASSIGNED_OK.has(next)) {
    return "Assign someone before moving this task past To do.";
  }
  return null;
}

type Timestamps = { startedAt: Date | null; completedAt: Date | null };

/** The status and lifecycle timestamps after moving a task to `next`. */
export function moveTo(
  task: { status: TaskStatus } & Timestamps,
  next: TaskStatus,
  now = new Date(),
): { status: TaskStatus } & Timestamps {
  return {
    status: next,
    // First time work starts; kept if the task moves back and forth.
    startedAt: task.startedAt ?? (next === "IN_PROGRESS" ? now : null),
    // Set on entering Done, cleared when reopened.
    completedAt: next === "DONE" ? (task.status === "DONE" ? task.completedAt : now) : null,
  };
}

/**
 * The status after the assignee changes (D12, D29): assigning a To-do task
 * makes it Assigned; removing the assignee from an unfinished task sends it
 * back to To do. Finished tasks keep their status.
 */
export function statusAfterAssign(status: TaskStatus, assigneeId: string | null): TaskStatus {
  if (assigneeId && status === "TODO") return "ASSIGNED";
  if (!assigneeId && !isFinished(status) && status !== "TODO") return "TODO";
  return status;
}
