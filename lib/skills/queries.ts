import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { groupMemberships, groupMemberSkills, skills } from "@/db/schema";
import { db } from "@/lib/db";

export type MemberSkill = { skillId: string; name: string; level: number };

/** Active members' skills in a group, by user id; highest level first. */
export async function listGroupMemberSkills(groupId: string): Promise<Map<string, MemberSkill[]>> {
  const rows = await db
    .select({
      userId: groupMemberSkills.userId,
      skillId: skills.id,
      name: skills.name,
      level: groupMemberSkills.level,
    })
    .from(groupMemberSkills)
    .innerJoin(skills, eq(skills.id, groupMemberSkills.skillId))
    .innerJoin(
      groupMemberships,
      and(
        eq(groupMemberships.userId, groupMemberSkills.userId),
        eq(groupMemberships.groupId, groupMemberSkills.groupId),
        isNull(groupMemberships.leftAt),
      ),
    )
    .where(eq(groupMemberSkills.groupId, groupId))
    .orderBy(desc(groupMemberSkills.level), asc(sql`lower(${skills.name})`));

  const byUser = new Map<string, MemberSkill[]>();
  for (const { userId, ...skill } of rows) {
    byUser.set(userId, [...(byUser.get(userId) ?? []), skill]);
  }
  return byUser;
}

/** Catalog names for suggestions while typing, alphabetically. */
export async function listSkillNames(limit = 1000): Promise<string[]> {
  const rows = await db
    .select({ name: skills.name })
    .from(skills)
    .orderBy(asc(sql`lower(${skills.name})`))
    .limit(limit);
  return rows.map((r) => r.name);
}
