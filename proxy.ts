import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/session-cookie";

// Routing by sign-in state. This only checks that a session cookie exists;
// pages still validate the session with requireUser(), which also clears a
// stale cookie (see app/api/session/expired).
//   "/"                          signed in -> /dashboard, otherwise the landing page
//   /dashboard/*, /settings/*    signed out -> /login
export function proxy(req: NextRequest) {
  const signedIn = req.cookies.has(SESSION_COOKIE);

  if (req.nextUrl.pathname === "/") {
    return signedIn
      ? NextResponse.redirect(new URL("/dashboard", req.url))
      : NextResponse.next();
  }

  if (!signedIn) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
}

export const config = {
  matcher: ["/", "/dashboard/:path*", "/settings/:path*", "/groups/:path*"],
};
