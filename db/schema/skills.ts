import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  pgTable,
  primaryKey,
  smallint,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { groupMemberships } from "./groups";

// D21: one shared catalog. Names are unique ignoring case, so "react" reuses
// "React". Seeded by a migration; typing a new name adds it.
export const skills = pgTable(
  "skills",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 40 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("skills_name_lower_key").on(sql`lower(${t.name})`),
    check("skills_name_not_blank", sql`length(btrim(${t.name})) > 0`),
  ],
);

// A member's skill level (1-5) in one group. Belongs to the membership, so it
// is kept while the membership is inactive (D25) and removed with the group.
export const groupMemberSkills = pgTable(
  "group_member_skills",
  {
    userId: uuid("user_id").notNull(),
    groupId: uuid("group_id").notNull(),
    skillId: uuid("skill_id")
      .notNull()
      .references(() => skills.id, { onDelete: "cascade" }),
    level: smallint("level").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.groupId, t.skillId] }),
    foreignKey({
      name: "group_member_skills_membership_fk",
      columns: [t.userId, t.groupId],
      foreignColumns: [groupMemberships.userId, groupMemberships.groupId],
    }).onDelete("cascade"),
    // For "who in this group knows X" (assignee recommendations).
    index("group_member_skills_group_skill_idx").on(t.groupId, t.skillId),
    check("group_member_skills_level_range", sql`${t.level} BETWEEN 1 AND 5`),
  ],
);
