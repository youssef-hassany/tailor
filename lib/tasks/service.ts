import { and, eq, sql } from "drizzle-orm";
import { groups, tasks } from "@/db/schema";
import { db } from "@/lib/db";
import { activeMember, GroupError, requireActor, type Tx } from "@/lib/groups/service";
import {
  assignError,
  canChangeStatus,
  canCreateTask,
  canDeleteTask,
  canEditTask,
  moveTo,
  statusAfterAssign,
  statusError,
  type TaskStatus,
} from "@/lib/tasks/rules";
import type { TaskInput } from "@/lib/tasks/schemas";

// All task writes. Like the group services: each checks the actor's active
// membership and permissions inside a transaction and throws GroupError with
// a user-safe message. Tasks are addressed by (groupId, taskId), so a task id
// from another group is simply "not found".

const TASK_NOT_FOUND = () => new GroupError("Task not found.", "NOT_FOUND");

/** The task, locked for this transaction. */
async function lockTask(tx: Tx, groupId: string, taskId: string) {
  const [task] = await tx
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, taskId), eq(tasks.groupId, groupId)))
    .for("update");
  if (!task) throw TASK_NOT_FOUND();
  return task;
}

/**
 * Lock the group row. Leaving and removal lock it too, so an assignee can't
 * leave between the membership check and the assignment.
 */
async function lockGroupRow(tx: Tx, groupId: string) {
  const [group] = await tx.select().from(groups).where(eq(groups.id, groupId)).for("update");
  if (!group) throw new GroupError("Group not found.", "NOT_FOUND");
  return group;
}

async function assertAssignable(tx: Tx, groupId: string, assigneeId: string) {
  if (!(await activeMember(tx, groupId, assigneeId))) {
    throw new GroupError("The assignee must be a member of this group.");
  }
}

/** D9, D27, D28. Returns the new task's per-group number. */
export async function createTask(
  actorId: string,
  groupId: string,
  input: TaskInput,
  assigneeId: string | null = null,
): Promise<number> {
  return db.transaction(async (tx) => {
    const group = await lockGroupRow(tx, groupId);
    const actor = await requireActor(tx, groupId, actorId);
    if (!canCreateTask(actor.role, group.membersCanCreateTasks)) {
      throw new GroupError("Only admins and owners can create tasks in this group.", "FORBIDDEN");
    }
    if (assigneeId) {
      const error = assignError(actor, { assignedTo: null, status: "TODO" }, assigneeId);
      if (error) throw new GroupError(error, "FORBIDDEN");
      await assertAssignable(tx, groupId, assigneeId);
    }

    // D2: next number, atomically (the row is already locked).
    const [{ number }] = await tx
      .update(groups)
      .set({ lastTaskNumber: sql`${groups.lastTaskNumber} + 1` })
      .where(eq(groups.id, groupId))
      .returning({ number: groups.lastTaskNumber });

    await tx.insert(tasks).values({
      ...input,
      groupId,
      number,
      source: "MANUAL",
      createdBy: actorId,
      assignedTo: assigneeId,
      status: statusAfterAssign("TODO", assigneeId),
    });
    return number;
  });
}

/** D30: the creator, admins and owners edit the details. */
export async function updateTask(actorId: string, groupId: string, taskId: string, input: TaskInput) {
  await db.transaction(async (tx) => {
    const actor = await requireActor(tx, groupId, actorId);
    const task = await lockTask(tx, groupId, taskId);
    if (!canEditTask(actor, task)) {
      throw new GroupError("Only the task's creator, admins and owners can edit it.", "FORBIDDEN");
    }
    await tx.update(tasks).set(input).where(eq(tasks.id, task.id));
  });
}

/** D30: admins and owners only. */
export async function deleteTask(actorId: string, groupId: string, taskId: string) {
  await db.transaction(async (tx) => {
    const actor = await requireActor(tx, groupId, actorId);
    const task = await lockTask(tx, groupId, taskId);
    if (!canDeleteTask(actor.role)) {
      throw new GroupError("Only admins and owners can delete tasks. Cancel it instead.", "FORBIDDEN");
    }
    await tx.delete(tasks).where(eq(tasks.id, task.id));
  });
}

/** D28: set or remove the assignee (null). Adjusts the status (D12, D29). */
export async function assignTask(
  actorId: string,
  groupId: string,
  taskId: string,
  assigneeId: string | null,
) {
  await db.transaction(async (tx) => {
    await lockGroupRow(tx, groupId);
    const actor = await requireActor(tx, groupId, actorId);
    const task = await lockTask(tx, groupId, taskId);
    if (task.assignedTo === assigneeId) return;

    const error = assignError(actor, task, assigneeId);
    if (error) throw new GroupError(error, "FORBIDDEN");
    if (assigneeId) await assertAssignable(tx, groupId, assigneeId);

    const status = statusAfterAssign(task.status, assigneeId);
    await tx
      .update(tasks)
      .set({ assignedTo: assigneeId, ...moveTo(task, status) })
      .where(eq(tasks.id, task.id));
  });
}

/** D29: the assignee, admins and owners; used by the board's drag and drop. */
export async function changeTaskStatus(
  actorId: string,
  groupId: string,
  taskId: string,
  status: TaskStatus,
) {
  await db.transaction(async (tx) => {
    const actor = await requireActor(tx, groupId, actorId);
    const task = await lockTask(tx, groupId, taskId);
    if (task.status === status) return;
    if (!canChangeStatus(actor, task)) {
      throw new GroupError("Only the assignee, admins and owners can move this task.", "FORBIDDEN");
    }
    const error = statusError(task, status);
    if (error) throw new GroupError(error);
    await tx.update(tasks).set(moveTo(task, status)).where(eq(tasks.id, task.id));
  });
}
