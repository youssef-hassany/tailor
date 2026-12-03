import { randomBytes } from "node:crypto";
import { pool } from "@/lib/db";
import { profileFromProvider } from "@/lib/profile";

export type Provider = "google" | "github";
export const isProvider = (p: string): p is Provider =>
  p === "google" || p === "github";

type Profile = {
  id: string;
  email: string | null;
  emailVerified: boolean;
  username: string;
  name: string | null; // display name from the provider -> nickname
  imageUrl: string | null; // avatar from the provider -> profile image
};

const config = {
  google: {
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    scope: "openid email profile",
    clientId: process.env.GOOGLE_CLIENT_ID!,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
  },
  github: {
    authorizeUrl: "https://github.com/login/oauth/authorize",
    tokenUrl: "https://github.com/login/oauth/access_token",
    scope: "read:user user:email",
    clientId: process.env.GITHUB_CLIENT_ID!,
    clientSecret: process.env.GITHUB_CLIENT_SECRET!,
  },
} as const;

const redirectUri = (p: Provider) =>
  `${process.env.APP_URL}/api/auth/${p}/callback`;

export function buildAuthorizeUrl(provider: Provider, state: string) {
  const c = config[provider];
  const url = new URL(c.authorizeUrl);
  url.searchParams.set("client_id", c.clientId);
  url.searchParams.set("redirect_uri", redirectUri(provider));
  url.searchParams.set("scope", c.scope);
  url.searchParams.set("state", state);
  if (provider === "google") url.searchParams.set("response_type", "code");
  return url.toString();
}

export async function exchangeCode(provider: Provider, code: string) {
  const c = config[provider];
  const res = await fetch(c.tokenUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: new URLSearchParams({
      client_id: c.clientId,
      client_secret: c.clientSecret,
      code,
      redirect_uri: redirectUri(provider),
      grant_type: "authorization_code",
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) throw new Error("Token exchange failed");
  return data.access_token as string;
}

export async function getProfile(
  provider: Provider,
  accessToken: string,
): Promise<Profile> {
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    Accept: "application/json",
    "User-Agent": "my-app", // GitHub requires a User-Agent
  };

  if (provider === "google") {
    const res = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      { headers },
    );
    const p = await res.json();
    return {
      id: p.sub,
      email: p.email ?? null,
      emailVerified: p.email_verified === true,
      username: (p.email ?? "user").split("@")[0],
      name: typeof p.name === "string" ? p.name : null,
      imageUrl: typeof p.picture === "string" ? p.picture : null,
    };
  }

  const [userRes, emailsRes] = await Promise.all([
    fetch("https://api.github.com/user", { headers }),
    fetch("https://api.github.com/user/emails", { headers }),
  ]);
  const user = await userRes.json();
  const emails: { email: string; primary: boolean; verified: boolean }[] =
    await emailsRes.json();
  const primary = emails.find((e) => e.primary && e.verified);
  return {
    id: String(user.id),
    email: primary?.email ?? null,
    emailVerified: !!primary,
    username: user.login,
    name: typeof user.name === "string" ? user.name : null,
    imageUrl: typeof user.avatar_url === "string" ? user.avatar_url : null,
  };
}

export async function findOrCreateOAuthUser(
  provider: Provider,
  profile: Profile,
) {
  const linked = await pool.query(
    "SELECT user_id FROM oauth_accounts WHERE provider = $1 AND provider_user_id = $2",
    [provider, profile.id],
  );
  if (linked.rows[0]) return linked.rows[0].user_id as string;

  // Only trust emails the provider has verified
  if (!profile.email || !profile.emailVerified)
    throw new Error("No verified email");
  const email = profile.email.toLowerCase();
  const { nickname, profileImage } = profileFromProvider(profile);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const existing = await client.query(
      "SELECT id, email_verified FROM users WHERE email = $1",
      [email],
    );
    let userId: string;

    if (existing.rows[0]) {
      userId = existing.rows[0].id;
      if (!existing.rows[0].email_verified) {
        // The local account's email was never verified, so whoever registered it
        // may not own it. Drop that password so it can't be used to take over.
        await client.query(
          "UPDATE users SET password_hash = NULL, email_verified = true, updated_at = now() WHERE id = $1",
          [userId],
        );
      }
      // First link of this provider: fill profile fields the user hasn't set.
      await client.query(
        `UPDATE users
            SET nickname = COALESCE(nickname, $2),
                profile_image = COALESCE(profile_image, $3),
                updated_at = now()
          WHERE id = $1 AND (nickname IS NULL OR profile_image IS NULL)`,
        [userId, nickname, profileImage],
      );
    } else {
      const base =
        profile.username.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || "user";
      const username = `${base}-${randomBytes(3).toString("hex")}`;
      const created = await client.query(
        `INSERT INTO users (username, email, email_verified, nickname, profile_image)
         VALUES ($1, $2, true, $3, $4) RETURNING id`,
        [username, email, nickname, profileImage],
      );
      userId = created.rows[0].id;
    }

    await client.query(
      "INSERT INTO oauth_accounts (provider, provider_user_id, user_id) VALUES ($1, $2, $3)",
      [provider, profile.id, userId],
    );
    await client.query("COMMIT");
    return userId;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
