import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { buildAuthorizeUrl, isProvider } from "@/lib/oauth";
import { DEFAULT_AFTER_LOGIN, safeNext } from "@/lib/safe-next";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ provider: string }> },
) {
  const { provider } = await params;
  if (!isProvider(provider)) return new NextResponse(null, { status: 404 });

  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax", // lax is required so it's sent on the redirect back from the provider
    path: "/",
    maxAge: 600,
  } as const;
  const store = await cookies();
  const state = randomBytes(32).toString("base64url");
  store.set("oauth_state", state, cookieOptions);

  // Where to go after signing in (e.g. back to an invite link).
  const next = safeNext(new URL(req.url).searchParams.get("next"));
  if (next === DEFAULT_AFTER_LOGIN) store.delete("oauth_next");
  else store.set("oauth_next", next, cookieOptions);

  return NextResponse.redirect(buildAuthorizeUrl(provider, state));
}
