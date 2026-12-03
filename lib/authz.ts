import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";

// Group roles, lowest to highest. A role satisfies every role at or below it.
export const GROUP_ROLES = ["USER", "ADMIN", "OWNER"] as const;
export type GroupRole = (typeof GROUP_ROLES)[number];

export function hasRole(role: GroupRole, minRole: GroupRole): boolean {
  return GROUP_ROLES.indexOf(role) >= GROUP_ROLES.indexOf(minRole);
}

// The signed-in user, or a redirect to /login. Use this in server components
// and server actions; proxy.ts only checks that a session cookie exists.
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

// requireMembership(groupId, minRole) arrives with the group_memberships table
// in Phase 1 and builds on requireUser() and hasRole().
