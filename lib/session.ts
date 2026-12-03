import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { pool } from "@/lib/db";
import { SESSION_COOKIE as COOKIE } from "@/lib/session-cookie";
const DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + DURATION_MS);

  await pool.query(
    "INSERT INTO sessions (id, user_id, expires_at) VALUES ($1, $2, $3)",
    [sha256(token), userId, expiresAt],
  );

  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function deleteSession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token)
    await pool.query("DELETE FROM sessions WHERE id = $1", [sha256(token)]);
  store.delete(COOKIE);
}

export type CurrentUser = {
  id: string;
  username: string;
  email: string;
  nickname: string | null;
  profileImage: string | null;
};

// cache() dedupes the query within a single request
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;

  const { rows } = await pool.query(
    `SELECT u.id, u.username, u.email, u.nickname, u.profile_image AS "profileImage"
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.id = $1 AND s.expires_at > now()`,
    [sha256(token)],
  );
  return (rows[0] as CurrentUser) ?? null;
});
