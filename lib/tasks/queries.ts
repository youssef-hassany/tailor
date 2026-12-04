import { asc, desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { tasks, users } from "@/db/schema";
import { db } from "@/lib/db";

const assignee = alias(users, "assignee");
const creator = alias(users, "creator");

/**
 * Every task in a group for the board, with the assignee's and creator's
 * display data. Within a column: most urgent first, then newest.
 */
export async function listBoardTasks(groupId: string) {
  return db
    .select({
      id: tasks.id,
      number: tasks.number,
      title: tasks.title,
      description: tasks.description,
      status: tasks.status,
      priority: tasks.priority,
      difficulty: tasks.difficulty,
      estimatedHours: tasks.estimatedHours,
      deadline: tasks.deadline,
      source: tasks.source,
      startedAt: tasks.startedAt,
      completedAt: tasks.completedAt,
      createdAt: tasks.createdAt,
      updatedAt: tasks.updatedAt,
      createdBy: tasks.createdBy,
      createdByName: sql<string | null>`coalesce(nullif(btrim(${creator.nickname}), ''), ${creator.username})`,
      assignedTo: tasks.assignedTo,
      assigneeName: sql<string | null>`coalesce(nullif(btrim(${assignee.nickname}), ''), ${assignee.username})`,
      assigneeImage: assignee.profileImage,
    })
    .from(tasks)
    .leftJoin(assignee, eq(assignee.id, tasks.assignedTo))
    .leftJoin(creator, eq(creator.id, tasks.createdBy))
    .where(eq(tasks.groupId, groupId))
    .orderBy(desc(tasks.priority), desc(tasks.createdAt), asc(tasks.number));
}

export type BoardTask = Awaited<ReturnType<typeof listBoardTasks>>[number];
