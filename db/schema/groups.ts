import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "./auth";

// Lowest to highest; lib/authz.ts relies on this order.
export const groupRole = pgEnum("group_role", ["USER", "ADMIN", "OWNER"]);

export const groups = pgTable(
  "groups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 100 }).notNull(),
    description: text("description"),
    // D7: private = invite-only; public = listed in "browse" and open to join.
    isPrivate: boolean("is_private").notNull().default(true),
    // D9: lets USERs create tasks (used from Phase 1 step 4).
    membersCanCreateTasks: boolean("members_can_create_tasks")
      .notNull()
      .default(false),
    // D2: the last task number handed out in this group (see tasks.number).
    lastTaskNumber: integer("last_task_number").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    check("groups_name_not_blank", sql`length(btrim(${t.name})) > 0`),
  ],
);

export const groupMemberships = pgTable(
  "group_memberships",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    role: groupRole("role").notNull().default("USER"),
    qualificationScore: smallint("qualification_score"),
    joinedAt: timestamp("joined_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    // D13: leaving deactivates the membership instead of deleting it, so
    // tasks keep their creator. Active members have left_at IS NULL.
    leftAt: timestamp("left_at", { withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.groupId] }),
    index("group_memberships_group_id_idx").on(t.groupId),
    check(
      "group_memberships_score_range",
      sql`${t.qualificationScore} IS NULL OR ${t.qualificationScore} BETWEEN 0 AND 100`,
    ),
  ],
);

export const groupInvites = pgTable(
  "group_invites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    // D16: only the hash is stored; the link is shown once when created.
    tokenHash: text("token_hash").notNull().unique(),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("group_invites_group_id_idx").on(t.groupId)],
);
