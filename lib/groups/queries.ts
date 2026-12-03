import { and, asc, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { cache } from "react";
import { groupInvites, groupMemberships, groups, users } from "@/db/schema";
import { db } from "@/lib/db";
import { hashInviteToken, inviteState } from "@/lib/groups/invites";

// Read-only group queries for pages. Writes live in lib/groups/service.ts.

const activeMembers = sql<number>`(
  SELECT count(*)::int FROM ${groupMemberships} m
  WHERE m.group_id = ${groups.id} AND m.left_at IS NULL
)`;

/** The groups a user is an active member of, with their role in each. */
export async function listMyGroups(userId: string) {
  return db
    .select({
      id: groups.id,
      name: groups.name,
      description: groups.description,
      key: groups.key,
      isPrivate: groups.isPrivate,
      role: groupMemberships.role,
      memberCount: activeMembers,
    })
    .from(groupMemberships)
    .innerJoin(groups, eq(groups.id, groupMemberships.groupId))
    .where(and(eq(groupMemberships.userId, userId), isNull(groupMemberships.leftAt)))
    .orderBy(asc(sql`lower(${groups.name})`));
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
      key: groups.key,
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
      key: groups.key,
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
