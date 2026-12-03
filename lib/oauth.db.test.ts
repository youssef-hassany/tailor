import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Database tests: run only when TEST_DATABASE_URL points at a disposable,
// migrated database, e.g.
//   TEST_DATABASE_URL=postgres://postgres:test@localhost:5432/postgres npm test
// They only create and delete their own rows (emails ending in @oauth-test.invalid).
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("findOrCreateOAuthUser (database)", () => {
  let oauth: typeof import("@/lib/oauth");
  let pool: typeof import("@/lib/db").pool;
  const run = randomUUID().slice(0, 8);
  const email = (name: string) => `${name}-${run}@oauth-test.invalid`;

  const profile = (overrides: Partial<Parameters<typeof oauth.findOrCreateOAuthUser>[1]>) => ({
    id: `pid-${run}-${randomUUID()}`,
    email: email("x"),
    emailVerified: true,
    username: "someone",
    name: null,
    imageUrl: null,
    ...overrides,
  });

  const getUser = async (id: string) =>
    (
      await pool.query(
        "SELECT nickname, profile_image, password_hash, email_verified FROM users WHERE id = $1",
        [id],
      )
    ).rows[0];

  beforeAll(async () => {
    process.env.DATABASE_URL = url; // lib/db reads it when first imported
    oauth = await import("@/lib/oauth");
    pool = (await import("@/lib/db")).pool;
  });

  afterAll(async () => {
    await pool?.query("DELETE FROM users WHERE email LIKE $1", [`%-${run}@oauth-test.invalid`]);
    await pool?.end();
  });

  it("creates a new user with the provider's name and picture", async () => {
    const id = await oauth.findOrCreateOAuthUser(
      "google",
      profile({ email: email("new"), name: "Sara M.", imageUrl: "https://lh3.example.com/a" }),
    );
    expect(await getUser(id)).toMatchObject({
      nickname: "Sara M.",
      profile_image: "https://lh3.example.com/a",
      password_hash: null,
      email_verified: true,
    });
  });

  it("drops a non-https provider picture", async () => {
    const id = await oauth.findOrCreateOAuthUser(
      "github",
      profile({ email: email("insecure"), imageUrl: "http://example.com/a.png" }),
    );
    expect((await getUser(id)).profile_image).toBeNull();
  });

  it("fills only empty profile fields when linking an existing account", async () => {
    const { rows } = await pool.query(
      `INSERT INTO users (username, email, email_verified, nickname)
       VALUES ($1, $2, true, 'Chosen name') RETURNING id`,
      [`existing-${run}`, email("existing")],
    );
    const id = await oauth.findOrCreateOAuthUser(
      "github",
      profile({ email: email("existing"), name: "GitHub Name", imageUrl: "https://avatars.example.com/1" }),
    );
    expect(id).toBe(rows[0].id);
    expect(await getUser(id)).toMatchObject({
      nickname: "Chosen name", // not overwritten
      profile_image: "https://avatars.example.com/1", // was empty, now filled
    });
  });

  it("still clears the password of an unverified account it links to", async () => {
    await pool.query(
      `INSERT INTO users (username, email, password_hash) VALUES ($1, $2, 'salt:hash')`,
      [`unverified-${run}`, email("unverified")],
    );
    const id = await oauth.findOrCreateOAuthUser("google", profile({ email: email("unverified") }));
    expect(await getUser(id)).toMatchObject({ password_hash: null, email_verified: true });
  });

  it("returns the same user on later sign-ins without changing the profile", async () => {
    const p = profile({ email: email("repeat"), name: "First", imageUrl: "https://a.example.com/1" });
    const id = await oauth.findOrCreateOAuthUser("google", p);
    await pool.query("UPDATE users SET nickname = 'Edited' WHERE id = $1", [id]);
    const again = await oauth.findOrCreateOAuthUser("google", { ...p, name: "Changed at Google" });
    expect(again).toBe(id);
    expect((await getUser(id)).nickname).toBe("Edited");
  });

  it("rejects an unverified provider email", async () => {
    await expect(
      oauth.findOrCreateOAuthUser("google", profile({ email: email("nope"), emailVerified: false })),
    ).rejects.toThrow("No verified email");
  });
});
