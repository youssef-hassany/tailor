import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getGroupForMember } from "@/lib/groups/queries";
import { type GroupRole, hasRole } from "@/lib/groups/rules";
import { uuidSchema } from "@/lib/groups/schemas";
import { getCurrentUser } from "@/lib/session";
import { SESSION_COOKIE } from "@/lib/session-cookie";

export { GROUP_ROLES, type GroupRole, hasRole } from "@/lib/groups/rules";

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

/**
 * The signed-in user and their group, if they are an active member with at
 * least `minRole`. Otherwise the page renders "not found": non-members can't
 * tell a private group from one that doesn't exist.
 * Pages use this for reading; writes are re-checked in lib/groups/service.ts.
 */
export async function requireMembership(groupId: string, minRole: GroupRole = "USER") {
  const user = await requireUser();
  if (!uuidSchema.safeParse(groupId).success) notFound();
  const group = await getGroupForMember(groupId, user.id);
  if (!group || !hasRole(group.role, minRole)) notFound();
  return { user, group };
}
