import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { SESSION_COOKIE } from "@/lib/session-cookie";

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
  if (!user) {
    // A cookie without a valid session (expired or deleted) must be cleared,
    // or proxy.ts would keep sending "/" to /dashboard and the landing page
    // would be unreachable. Pages can't delete cookies, so a route does it.
    const staleCookie = (await cookies()).has(SESSION_COOKIE);
    redirect(staleCookie ? "/api/session/expired" : "/login");
  }
  return user;
}

// requireMembership(groupId, minRole) arrives with the group_memberships table
// in Phase 1 and builds on requireUser() and hasRole().
