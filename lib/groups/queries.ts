import { and, asc, desc, eq, gt, inArray, isNull, lte, sql } from "drizzle-orm";
import { cache } from "react";
import { groupInvites, groupMemberships, groups, tasks, users } from "@/db/schema";
import { db } from "@/lib/db";
import { hashInviteToken, inviteState } from "@/lib/groups/invites";

// Read-only group queries for pages. Writes live in lib/groups/service.ts.

const activeMembers = sql<number>`(
  SELECT count(*)::int FROM ${groupMemberships} m
  WHERE m.group_id = ${groups.id} AND m.left_at IS NULL
)`;

const taskCount = (where: ReturnType<typeof sql>) => sql<number>`(
  SELECT count(*)::int FROM ${tasks} t WHERE t.group_id = ${groups.id} AND ${where}
)`;

/**
 * The groups a user is an active member of, with their role in each and
 * task counts for the dashboard: progress (done of all but cancelled) and
 * the unfinished tasks assigned to the user.
 */
export async function listMyGroups(userId: string) {
  return db
    .select({
      id: groups.id,
      name: groups.name,
      description: groups.description,
      isPrivate: groups.isPrivate,
      role: groupMemberships.role,
      memberCount: activeMembers,
      taskCount: taskCount(sql`t.status <> 'CANCELLED'`),
      doneCount: taskCount(sql`t.status = 'DONE'`),
      myOpenCount: taskCount(sql`t.assigned_to = ${userId} AND t.status NOT IN ('DONE', 'CANCELLED')`),
    })
    .from(groupMemberships)
    .innerJoin(groups, eq(groups.id, groupMemberships.groupId))
    .where(and(eq(groupMemberships.userId, userId), isNull(groupMemberships.leftAt)))
    .orderBy(asc(sql`lower(${groups.name})`));
}

/** Up to `limit` active members per group (owners first) for avatar stacks. */
export async function listMemberPreviews(groupIds: string[], limit = 4) {
  if (groupIds.length === 0) return new Map<string, { name: string; image: string | null }[]>();
  const ranked = db
    .select({
      groupId: groupMemberships.groupId,
      name: sql<string>`coalesce(nullif(btrim(${users.nickname}), ''), ${users.username})`.as("name"),
      image: users.profileImage,
      rank: sql<number>`row_number() over (
        partition by ${groupMemberships.groupId}
        order by ${groupMemberships.role} desc, ${groupMemberships.joinedAt}
      )`.as("rank"),
    })
    .from(groupMemberships)
    .innerJoin(users, eq(users.id, groupMemberships.userId))
    .where(and(inArray(groupMemberships.groupId, groupIds), isNull(groupMemberships.leftAt)))
    .as("ranked");
  const rows = await db.select().from(ranked).where(lte(ranked.rank, limit)).orderBy(ranked.rank);

  const byGroup = new Map<string, { name: string; image: string | null }[]>();
  for (const r of rows) {
    const list = byGroup.get(r.groupId) ?? [];
    list.push({ name: r.name, image: r.image });
    byGroup.set(r.groupId, list);
  }
  return byGroup;
}

/**
 * A group plus the user's role in it, or null when the group doesn't exist or
 * the user isn't an active member. Cached per request: the group layout and
 * page both call it.
 */
export const getGroupForMember = cache(async (groupId: string, userId: string) => {
  const [row] = await db
    .select({
      id: groups.id,
      name: groups.name,
      description: groups.description,
      isPrivate: groups.isPrivate,
      membersCanCreateTasks: groups.membersCanCreateTasks,
      createdAt: groups.createdAt,
      role: groupMemberships.role,
      memberCount: activeMembers,
    })
    .from(groups)
    .innerJoin(
      groupMemberships,
      and(
        eq(groupMemberships.groupId, groups.id),
        eq(groupMemberships.userId, userId),
        isNull(groupMemberships.leftAt),
      ),
    )
    .where(eq(groups.id, groupId));
  return row ?? null;
});

export type GroupForMember = NonNullable<Awaited<ReturnType<typeof getGroupForMember>>>;

/** Active members, owners first, then admins, then by name. */
export async function listMembers(groupId: string) {
  return db
    .select({
      userId: users.id,
      username: users.username,
      nickname: users.nickname,
      profileImage: users.profileImage,
      role: groupMemberships.role,
      qualificationScore: groupMemberships.qualificationScore,
      joinedAt: groupMemberships.joinedAt,
    })
    .from(groupMemberships)
    .innerJoin(users, eq(users.id, groupMemberships.userId))
    .where(and(eq(groupMemberships.groupId, groupId), isNull(groupMemberships.leftAt)))
    .orderBy(
      desc(groupMemberships.role), // enum order USER < ADMIN < OWNER
      asc(sql`lower(coalesce(${users.nickname}, ${users.username}))`),
    );
}

/** Invite links that still work (not revoked, not expired). */
export async function listActiveInvites(groupId: string) {
  return db
    .select({
      id: groupInvites.id,
      createdAt: groupInvites.createdAt,
      expiresAt: groupInvites.expiresAt,
      createdByName: sql<string | null>`coalesce(${users.nickname}, ${users.username})`,
    })
    .from(groupInvites)
    .leftJoin(users, eq(users.id, groupInvites.createdBy))
    .where(
      and(
        eq(groupInvites.groupId, groupId),
        isNull(groupInvites.revokedAt),
        gt(groupInvites.expiresAt, sql`now()`),
      ),
    )
    .orderBy(desc(groupInvites.createdAt));
}

/** Public groups the user hasn't joined (D7), most members first. */
export async function listPublicGroups(userId: string, limit = 50) {
  return db
    .select({
      id: groups.id,
      name: groups.name,
      description: groups.description,
      memberCount: activeMembers,
    })
    .from(groups)
    .where(
      and(
        eq(groups.isPrivate, false),
        sql`NOT EXISTS (
          SELECT 1 FROM ${groupMemberships} m
          WHERE m.group_id = ${groups.id} AND m.user_id = ${userId} AND m.left_at IS NULL
        )`,
      ),
    )
    .orderBy(desc(activeMembers), asc(groups.name))
    .limit(limit);
}

/** What the invite page shows: the group, and whether the link still works. */
export async function getInvite(token: string, userId: string) {
  const [row] = await db
    .select({
      groupId: groups.id,
      groupName: groups.name,
      groupDescription: groups.description,
      expiresAt: groupInvites.expiresAt,
      revokedAt: groupInvites.revokedAt,
      memberCount: activeMembers,
      alreadyMember: sql<boolean>`EXISTS (
        SELECT 1 FROM ${groupMemberships} m
        WHERE m.group_id = ${groups.id} AND m.user_id = ${userId} AND m.left_at IS NULL
      )`,
    })
    .from(groupInvites)
    .innerJoin(groups, eq(groups.id, groupInvites.groupId))
    .where(eq(groupInvites.tokenHash, hashInviteToken(token)));
  if (!row) return null;
  return { ...row, state: inviteState(row) };
}
