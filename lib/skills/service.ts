import { and, count, eq, sql } from "drizzle-orm";
import { groupMemberships, groupMemberSkills, skills } from "@/db/schema";
import { db } from "@/lib/db";
import { activeMember, GroupError, requireActor, type Tx } from "@/lib/groups/service";
import { canEditSkills, MAX_SKILLS_PER_MEMBER } from "@/lib/skills/rules";

// Writes for member skills. Like lib/groups/service.ts: each function checks
// the actor's active membership and permission inside a transaction and
// throws GroupError with a user-safe message.

/** The actor may edit the target's skills, and the target is an active member. */
async function authorize(tx: Tx, groupId: string, actorId: string, targetUserId: string) {
  const actor = await requireActor(tx, groupId, actorId);
  if (!canEditSkills(actor, targetUserId)) {
    throw new GroupError("Only the member and the group's owners can edit their skills.", "FORBIDDEN");
  }
  const target = await activeMember(tx, groupId, targetUserId);
  if (!target) throw new GroupError("That person isn't a member of this group.");
  // Lock the membership so concurrent adds can't pass the limit together.
  await tx
    .select({ userId: groupMemberships.userId })
    .from(groupMemberships)
    .where(and(eq(groupMemberships.groupId, groupId), eq(groupMemberships.userId, targetUserId)))
    .for("update");
}

/** D21: the catalog skill with this name (ignoring case), created if new. */
async function findOrCreateSkill(tx: Tx, name: string): Promise<string> {
  await tx.insert(skills).values({ name }).onConflictDoNothing();
  const [skill] = await tx
    .select({ id: skills.id })
    .from(skills)
    .where(sql`lower(${skills.name}) = lower(${name})`);
  return skill.id;
}

/**
 * Add a skill to a member, or change its level if they already have it.
 * `name` and `level` must already be validated (lib/skills/schemas.ts).
 */
export async function setMemberSkill(
  actorId: string,
  groupId: string,
  targetUserId: string,
  name: string,
  level: number,
) {
  await db.transaction(async (tx) => {
    await authorize(tx, groupId, actorId, targetUserId);
    const skillId = await findOrCreateSkill(tx, name);
    const mine = and(
      eq(groupMemberSkills.groupId, groupId),
      eq(groupMemberSkills.userId, targetUserId),
    );

    const [existing] = await tx
      .select({ skillId: groupMemberSkills.skillId })
      .from(groupMemberSkills)
      .where(and(mine, eq(groupMemberSkills.skillId, skillId)));
    if (existing) {
      await tx
        .update(groupMemberSkills)
        .set({ level })
        .where(and(mine, eq(groupMemberSkills.skillId, skillId)));
      return;
    }

    const [{ n }] = await tx.select({ n: count() }).from(groupMemberSkills).where(mine);
    if (n >= MAX_SKILLS_PER_MEMBER) {
      throw new GroupError(`A member can list at most ${MAX_SKILLS_PER_MEMBER} skills per group.`);
    }
    await tx.insert(groupMemberSkills).values({ userId: targetUserId, groupId, skillId, level });
  });
}

export async function removeMemberSkill(
  actorId: string,
  groupId: string,
  targetUserId: string,
  skillId: string,
) {
  await db.transaction(async (tx) => {
    await authorize(tx, groupId, actorId, targetUserId);
    await tx
      .delete(groupMemberSkills)
      .where(
        and(
          eq(groupMemberSkills.groupId, groupId),
          eq(groupMemberSkills.userId, targetUserId),
          eq(groupMemberSkills.skillId, skillId),
        ),
      );
  });
}
