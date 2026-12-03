import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { SESSION_COOKIE } from "@/lib/session-cookie";

// Reached from requireUser() when the session cookie no longer matches a valid
// session. Deletes the stale cookie and continues to /login. A valid session is
// never touched, so this link can't be used to log someone out.
export async function GET(req: Request) {
  const origin = new URL(req.url).origin;

  if (await getCurrentUser()) {
    return NextResponse.redirect(`${origin}/dashboard`);
  }

  (await cookies()).delete(SESSION_COOKIE);
  return NextResponse.redirect(`${origin}/login`);
}
