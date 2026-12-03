import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  exchangeCode,
  findOrCreateOAuthUser,
  getProfile,
  isProvider,
} from "@/lib/oauth";
import { safeNext } from "@/lib/safe-next";
import { createSession } from "@/lib/session";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ provider: string }> },
) {
  const { provider } = await params;
  if (!isProvider(provider)) return new NextResponse(null, { status: 404 });

  const fail = () =>
    NextResponse.redirect(`${process.env.APP_URL}/login?error=oauth`);

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  const store = await cookies();
  const savedState = store.get("oauth_state")?.value;
  const next = safeNext(store.get("oauth_next")?.value);
  store.delete("oauth_state");
  store.delete("oauth_next");

  if (!code || !state || !savedState || state !== savedState) return fail();

  try {
    const accessToken = await exchangeCode(provider, code);
    const profile = await getProfile(provider, accessToken);
    const userId = await findOrCreateOAuthUser(provider, profile);
    await createSession(userId);
  } catch {
    return fail();
  }

  return NextResponse.redirect(`${process.env.APP_URL}${next}`);
}
