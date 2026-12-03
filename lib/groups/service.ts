import { and, count, eq, inArray, isNotNull, isNull, not, sql } from "drizzle-orm";
import { groupInvites, groupMemberships, groups, tasks } from "@/db/schema";
import { db } from "@/lib/db";
import {
  hashInviteToken,
  inviteExpiry,
  inviteState,
  newInviteToken,
} from "@/lib/groups/invites";
import {
  canDeleteGroup,
  canManageGroup,
  type GroupRole,
  leaveError,
  removeError,
  roleChangeError,
} from "@/lib/groups/rules";
import type { CreateGroupInput, UpdateGroupInput } from "@/lib/groups/schemas";

// All group writes. Each function takes the acting user's id, checks their
// active membership and permissions inside a transaction, and throws
// GroupError with a message safe to show to the user.
//
// Membership changes lock the group row first (SELECT ... FOR UPDATE), which
// serializes concurrent changes to the same group, so rules like "never zero
// owners" (D8) can't be broken by two requests racing.

export class GroupError extends Error {
  constructor(
    message: string,
    readonly code: "NOT_FOUND" | "FORBIDDEN" | "INVALID" = "INVALID",
  ) {
    super(message);
  }
}

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const NOT_FOUND = () => new GroupError("Group not found.", "NOT_FOUND");

async function lockGroup(tx: Tx, groupId: string) {
  const [group] = await tx
    .select()
    .from(groups)
    .where(eq(groups.id, groupId))
    .for("update");
  if (!group) throw NOT_FOUND();
  return group;
}

export async function activeMember(tx: Tx, groupId: string, userId: string) {
  const [m] = await tx
    .select({ userId: groupMemberships.userId, role: groupMemberships.role })
    .from(groupMemberships)
    .where(
      and(
        eq(groupMemberships.groupId, groupId),
        eq(groupMemberships.userId, userId),
        isNull(groupMemberships.leftAt),
      ),
    );
  return m ?? null;
}

/** The actor's active membership; non-members get NOT_FOUND (don't leak private groups). */
export async function requireActor(tx: Tx, groupId: string, userId: string) {
  const m = await activeMember(tx, groupId, userId);
  if (!m) throw NOT_FOUND();
  return m;
}

async function ownerCount(tx: Tx, groupId: string): Promise<number> {
  const [r] = await tx
    .select({ n: count() })
    .from(groupMemberships)
    .where(
      and(
        eq(groupMemberships.groupId, groupId),
        eq(groupMemberships.role, "OWNER"),
        isNull(groupMemberships.leftAt),
      ),
    );
  return r?.n ?? 0;
}

/** Add or reactivate a membership as USER. Already-active members are left as they are. */
async function join(tx: Tx, groupId: string, userId: string) {
  await tx
    .insert(groupMemberships)
    .values({ groupId, userId, role: "USER" })
    .onConflictDoUpdate({
      target: [groupMemberships.userId, groupMemberships.groupId],
      // D13: rejoining reactivates the old membership. The role starts over
      // as USER; the admins' qualification score is kept.
      set: { leftAt: null, role: "USER", joinedAt: sql`now()` },
      setWhere: isNotNull(groupMemberships.leftAt),
    });
}

// --- Groups ------------------------------------------------------------------

export async function createGroup(userId: string, input: CreateGroupInput): Promise<string> {
  return db.transaction(async (tx) => {
    const [group] = await tx
      .insert(groups)
      .values({
        name: input.name,
        description: input.description,
        isPrivate: input.isPrivate,
      })
      .returning({ id: groups.id });
    await tx.insert(groupMemberships).values({ groupId: group.id, userId, role: "OWNER" });
    return group.id;
  });
}

export async function updateGroup(userId: string, groupId: string, input: UpdateGroupInput) {
  await db.transaction(async (tx) => {
    await lockGroup(tx, groupId);
    const actor = await requireActor(tx, groupId, userId);
    if (!canManageGroup(actor.role)) {
      throw new GroupError("Only admins and owners can change group settings.", "FORBIDDEN");
    }
    await tx
      .update(groups)
      .set({
        name: input.name,
        description: input.description,
        isPrivate: input.isPrivate,
        membersCanCreateTasks: input.membersCanCreateTasks,
      })
      .where(eq(groups.id, groupId));
  });
}

/**
 * D17: owner only, and the typed name must match exactly.
 * D26: `onlyIfSoleMember` is set when the last member "leaves" by deleting;
 * it refuses if someone else has joined since the page was loaded.
 */
export async function deleteGroup(
  userId: string,
  groupId: string,
  confirmName: string,
  { onlyIfSoleMember = false } = {},
) {
  await db.transaction(async (tx) => {
    const group = await lockGroup(tx, groupId);
    const actor = await requireActor(tx, groupId, userId);
    if (!canDeleteGroup(actor.role)) {
      throw new GroupError("Only an owner can delete the group.", "FORBIDDEN");
    }
    if (confirmName.trim() !== group.name) {
      throw new GroupError("The name you typed doesn't match the group's name.");
    }
    if (onlyIfSoleMember) {
      // Joining also locks the group row, so this count can't change under us.
      const [{ n }] = await tx
        .select({ n: count() })
        .from(groupMemberships)
        .where(and(eq(groupMemberships.groupId, groupId), isNull(groupMemberships.leftAt)));
      if (n > 1) {
        throw new GroupError("Someone else has joined this group. Reload the page to see them.");
      }
    }
    await tx.delete(groups).where(eq(groups.id, groupId)); // cascades
  });
}

// --- Members -----------------------------------------------------------------

export async function changeRole(
  userId: string,
  groupId: string,
  targetUserId: string,
  newRole: GroupRole,
) {
  await db.transaction(async (tx) => {
    await lockGroup(tx, groupId);
    const actor = await requireActor(tx, groupId, userId);
    const target = await activeMember(tx, groupId, targetUserId);
    if (!target) throw new GroupError("That person isn't a member of this group.");
    if (target.role === newRole) return;

    const error = roleChangeError(actor, target, newRole, await ownerCount(tx, groupId));
    if (error) throw new GroupError(error, "FORBIDDEN");

    await tx
      .update(groupMemberships)
      .set({ role: newRole })
      .where(and(eq(groupMemberships.groupId, groupId), eq(groupMemberships.userId, targetUserId)));
  });
}

export async function setQualificationScore(
  userId: string,
  groupId: string,
  targetUserId: string,
  score: number | null,
) {
  await db.transaction(async (tx) => {
    const actor = await requireActor(tx, groupId, userId);
    if (!canManageGroup(actor.role)) {
      throw new GroupError("Only admins and owners can set qualification scores.", "FORBIDDEN");
    }
    const updated = await tx
      .update(groupMemberships)
      .set({ qualificationScore: score })
      .where(
        and(
          eq(groupMemberships.groupId, groupId),
          eq(groupMemberships.userId, targetUserId),
          isNull(groupMemberships.leftAt),
        ),
      )
      .returning({ userId: groupMemberships.userId });
    if (updated.length === 0) throw new GroupError("That person isn't a member of this group.");
  });
}

async function deactivate(tx: Tx, groupId: string, memberId: string) {
  await tx
    .update(groupMemberships)
    .set({ leftAt: sql`now()` })
    .where(and(eq(groupMemberships.groupId, groupId), eq(groupMemberships.userId, memberId)));
  // D13/D29: unassign their unfinished tasks and send them back to To do.
  // Done and Cancelled tasks keep the assignee as work history.
  await tx
    .update(tasks)
    .set({ assignedTo: null, status: "TODO" })
    .where(
      and(
        eq(tasks.groupId, groupId),
        eq(tasks.assignedTo, memberId),
        not(inArray(tasks.status, ["DONE", "CANCELLED"])),
      ),
    );
}

export async function removeMember(userId: string, groupId: string, targetUserId: string) {
  await db.transaction(async (tx) => {
    await lockGroup(tx, groupId);
    const actor = await requireActor(tx, groupId, userId);
    const target = await activeMember(tx, groupId, targetUserId);
    if (!target) throw new GroupError("That person isn't a member of this group.");
    const error = removeError(actor, target);
    if (error) throw new GroupError(error, "FORBIDDEN");
    await deactivate(tx, groupId, targetUserId);
  });
}

export async function leaveGroup(userId: string, groupId: string) {
  await db.transaction(async (tx) => {
    await lockGroup(tx, groupId);
    const me = await requireActor(tx, groupId, userId);
    const error = leaveError(me, await ownerCount(tx, groupId));
    if (error) throw new GroupError(error, "FORBIDDEN");
    await deactivate(tx, groupId, userId);
  });
}

/** D7: anyone signed in can join a public group. */
export async function joinPublicGroup(userId: string, groupId: string) {
  await db.transaction(async (tx) => {
    const group = await lockGroup(tx, groupId);
    if (group.isPrivate) throw NOT_FOUND(); // don't reveal private groups
    await join(tx, groupId, userId);
  });
}

// --- Invites -----------------------------------------------------------------

/** Returns the raw token. It is not stored, so this is the only time it's available. */
export async function createInvite(userId: string, groupId: string) {
  return db.transaction(async (tx) => {
    const actor = await requireActor(tx, groupId, userId);
    if (!canManageGroup(actor.role)) {
      throw new GroupError("Only admins and owners can create invite links.", "FORBIDDEN");
    }
    const token = newInviteToken();
    const expiresAt = inviteExpiry();
    await tx.insert(groupInvites).values({
      groupId,
      tokenHash: hashInviteToken(token),
      createdBy: userId,
      expiresAt,
    });
    return { token, expiresAt };
  });
}

export async function revokeInvite(userId: string, groupId: string, inviteId: string) {
  await db.transaction(async (tx) => {
    const actor = await requireActor(tx, groupId, userId);
    if (!canManageGroup(actor.role)) {
      throw new GroupError("Only admins and owners can revoke invite links.", "FORBIDDEN");
    }
    await tx
      .update(groupInvites)
      .set({ revokedAt: sql`now()` })
      .where(
        and(
          eq(groupInvites.id, inviteId),
          eq(groupInvites.groupId, groupId),
          isNull(groupInvites.revokedAt),
        ),
      );
  });
}

/** Join through an invite link. Returns the group id. */
export async function acceptInvite(userId: string, token: string): Promise<string> {
  return db.transaction(async (tx) => {
    const [invite] = await tx
      .select()
      .from(groupInvites)
      .where(eq(groupInvites.tokenHash, hashInviteToken(token)));
    if (!invite || inviteState(invite) !== "valid") {
      throw new GroupError("This invite link is invalid or has expired.", "NOT_FOUND");
    }
    await lockGroup(tx, invite.groupId);
    await join(tx, invite.groupId, userId);
    return invite.groupId;
  });
}
