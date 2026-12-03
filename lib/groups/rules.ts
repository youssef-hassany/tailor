// Pure group rules: roles, permissions, and group keys. No database or
// framework imports, so they can be unit-tested exhaustively. The services in
// lib/groups/service.ts apply them inside transactions.

// Lowest to highest; must match the group_role enum in db/schema/groups.ts.
export const GROUP_ROLES = ["USER", "ADMIN", "OWNER"] as const;
export type GroupRole = (typeof GROUP_ROLES)[number];

export const ROLE_LABELS: Record<GroupRole, string> = {
  USER: "Member",
  ADMIN: "Admin",
  OWNER: "Owner",
};

/** A role satisfies every role at or below it. */
export function hasRole(role: GroupRole, minRole: GroupRole): boolean {
  return GROUP_ROLES.indexOf(role) >= GROUP_ROLES.indexOf(minRole);
}

type Member = { userId: string; role: GroupRole };

/** Edit settings, manage invites, set qualification scores. */
export const canManageGroup = (role: GroupRole) => hasRole(role, "ADMIN");

/** D17: only owners can delete a group. */
export const canDeleteGroup = (role: GroupRole) => role === "OWNER";

/**
 * Why `actor` may not give `target` the role `newRole`, or null if allowed.
 * `ownerCount` is the number of active owners in the group.
 */
export function roleChangeError(
  actor: Member,
  target: Member,
  newRole: GroupRole,
  ownerCount: number,
): string | null {
  if (!hasRole(actor.role, "ADMIN")) {
    return "Only admins and owners can change roles.";
  }
  if (actor.role === "ADMIN") {
    if (target.role === "OWNER") return "Only an owner can change an owner's role.";
    if (newRole === "OWNER") return "Only an owner can make someone an owner.";
  }
  if (target.role === "OWNER" && newRole !== "OWNER" && ownerCount <= 1) {
    return "A group needs at least one owner. Make someone else an owner first.";
  }
  return null;
}

/** Why `actor` may not remove `target` from the group, or null if allowed. */
export function removeError(actor: Member, target: Member): string | null {
  if (actor.userId === target.userId) return "Use “Leave group” to remove yourself.";
  if (!hasRole(actor.role, "ADMIN")) return "Only admins and owners can remove members.";
  if (actor.role === "ADMIN" && target.role === "OWNER") {
    return "Only an owner can remove an owner.";
  }
  return null;
}

/** Why `member` may not leave, or null if allowed (D8: never zero owners). */
export function leaveError(member: Member, ownerCount: number): string | null {
  if (member.role === "OWNER" && ownerCount <= 1) {
    return "You're the only owner. Make someone else an owner before leaving.";
  }
  return null;
}

// --- Group keys (D14) --------------------------------------------------------

export const GROUP_KEY_PATTERN = /^[A-Z]{2,6}$/;

/** Suggest a key from a group name: "Website Relaunch" -> "WR", "Tailor" -> "TAI". */
export function suggestGroupKey(name: string): string {
  const words = name
    .normalize("NFD") // split accents off letters: "É" -> "E" + accent mark
    .replace(/\p{M}/gu, "") // then drop the accent marks
    .toUpperCase()
    .split(/[^A-Z]+/)
    .filter(Boolean);

  const initials = words
    .slice(0, 4)
    .map((w) => w[0])
    .join("");
  if (initials.length >= 2) return initials;

  const first = (words[0] ?? "").slice(0, 3);
  return first.length >= 2 ? first : "GRP";
}
