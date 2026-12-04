"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/authz";
import { uuidSchema } from "@/lib/groups/schemas";
import { GroupError } from "@/lib/groups/service";
import { taskInputSchema, taskStatusSchema } from "@/lib/tasks/schemas";
import {
  assignTask,
  changeTaskStatus,
  createTask,
  deleteTask,
  updateTask,
} from "@/lib/tasks/service";

// Task server actions. Thin: session, Zod, then lib/tasks/service.ts, which
// enforces permissions.

const str = (fd: FormData, name: string) => String(fd.get(name) ?? "");

function id(value: unknown): string {
  const parsed = uuidSchema.safeParse(value);
  if (!parsed.success) throw new GroupError("Not found.", "NOT_FOUND");
  return parsed.data;
}

/** "" means nobody. */
function optionalId(value: unknown): string | null {
  return value === "" || value == null ? null : id(value);
}

function failed(e: unknown): ActionState {
  if (e instanceof GroupError) return { error: e.message };
  throw e;
}

function taskFields(fd: FormData) {
  return taskInputSchema.safeParse({
    title: str(fd, "title"),
    description: str(fd, "description"),
    priority: str(fd, "priority"),
    difficulty: str(fd, "difficulty"),
    estimatedHours: str(fd, "estimatedHours"),
    deadline: str(fd, "deadline"),
  });
}

export type CreateTaskState = (ActionState & { number?: number }) | undefined;

export async function createTaskAction(_: CreateTaskState, fd: FormData): Promise<CreateTaskState> {
  const user = await requireUser();
  const input = taskFields(fd);
  if (!input.success) return { fieldErrors: z.flattenError(input.error).fieldErrors };
  try {
    const number = await createTask(user.id, id(str(fd, "groupId")), input.data, optionalId(str(fd, "assigneeId")));
    refresh();
    return { ok: true, number };
  } catch (e) {
    return failed(e);
  }
}

export async function updateTaskAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const input = taskFields(fd);
  if (!input.success) return { fieldErrors: z.flattenError(input.error).fieldErrors };
  try {
    await updateTask(user.id, id(str(fd, "groupId")), id(str(fd, "taskId")), input.data);
  } catch (e) {
    return failed(e);
  }
  refresh();
  return { ok: true };
}

export async function deleteTaskAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  try {
    await deleteTask(user.id, id(str(fd, "groupId")), id(str(fd, "taskId")));
  } catch (e) {
    return failed(e);
  }
  refresh();
  return { ok: true };
}

export async function assignTaskAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  try {
    await assignTask(user.id, id(str(fd, "groupId")), id(str(fd, "taskId")), optionalId(str(fd, "assigneeId")));
  } catch (e) {
    return failed(e);
  }
  refresh();
  return { ok: true };
}

/** Called by the board's drag and drop (and the status picker) with plain arguments. */
export async function moveTaskAction(groupId: unknown, taskId: unknown, status: unknown): Promise<ActionState> {
  const user = await requireUser();
  const parsed = taskStatusSchema.safeParse(status);
  if (!parsed.success) return { error: "Unknown status." };
  try {
    await changeTaskStatus(user.id, id(groupId), id(taskId), parsed.data);
  } catch (e) {
    return failed(e);
  }
  refresh();
  return { ok: true };
}
