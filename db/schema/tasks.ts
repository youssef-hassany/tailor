import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { groupMemberships, groups } from "./groups";

// D12: board order. No BLOCKED; "needs attention" is a flag (D4).
export const taskStatus = pgEnum("task_status", [
  "TODO",
  "ASSIGNED",
  "IN_PROGRESS",
  "IN_REVIEW",
  "TESTING",
  "DONE",
  "CANCELLED",
]);

// D10: lowest to highest.
export const taskPriority = pgEnum("task_priority", ["LOW", "MEDIUM", "HIGH", "URGENT"]);

// One task model for every source (manual now; AI and GitHub later).
export const taskSource = pgEnum("task_source", ["MANUAL", "AI", "GITHUB"]);

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    // D2: per-group number, shown as #12. Taken from groups.last_task_number,
    // so numbers are never reused, even after a task is deleted.
    number: integer("number").notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    description: text("description"),
    status: taskStatus("status").notNull().default("TODO"),
    priority: taskPriority("priority").notNull().default("MEDIUM"),
    difficulty: smallint("difficulty"), // D10: 1-5
    estimatedHours: numeric("estimated_hours", { precision: 6, scale: 1, mode: "number" }),
    // A calendar day, not an instant, so it doesn't shift between time zones.
    deadline: date("deadline", { mode: "string" }),
    source: taskSource("source").notNull().default("MANUAL"),
    // The creator's and assignee's memberships in this group: (group_id,
    // created_by) and (group_id, assigned_to) reference group_memberships, so
    // the database guarantees both belong to the task's group. Memberships are
    // deactivated, never deleted (D13); the service checks an assignee is active.
    createdBy: uuid("created_by"),
    assignedTo: uuid("assigned_to"),
    needsAttention: boolean("needs_attention").notNull().default(false), // D4
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    unique("tasks_group_number_key").on(t.groupId, t.number),
    foreignKey({
      name: "tasks_created_by_membership_fk",
      columns: [t.createdBy, t.groupId],
      foreignColumns: [groupMemberships.userId, groupMemberships.groupId],
    }),
    foreignKey({
      name: "tasks_assigned_to_membership_fk",
      columns: [t.assignedTo, t.groupId],
      foreignColumns: [groupMemberships.userId, groupMemberships.groupId],
    }),
    index("tasks_group_status_idx").on(t.groupId, t.status),
    index("tasks_assigned_to_idx").on(t.assignedTo),
    check("tasks_title_not_blank", sql`length(btrim(${t.title})) > 0`),
    check("tasks_difficulty_range", sql`${t.difficulty} IS NULL OR ${t.difficulty} BETWEEN 1 AND 5`),
    check(
      "tasks_estimated_hours_range",
      sql`${t.estimatedHours} IS NULL OR (${t.estimatedHours} > 0 AND ${t.estimatedHours} <= 10000)`,
    ),
    check("tasks_number_positive", sql`${t.number} > 0`),
  ],
);
