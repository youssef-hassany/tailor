import { NextRequest, NextResponse } from "next/server";

// Fast redirect for signed-out visitors. This only checks that a session cookie
// exists; pages still validate the session with requireUser().
export function proxy(req: NextRequest) {
  if (!req.cookies.has("session")) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
}

export const config = { matcher: ["/dashboard/:path*", "/settings/:path*"] };
