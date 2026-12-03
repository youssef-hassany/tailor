import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Database tests for member skills. Run only when TEST_DATABASE_URL points at
// a disposable, migrated database; only touch rows they create (skills they
// add have names ending in this run's id).
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("member skills (database)", () => {
  let groups: typeof import("@/lib/groups/service");
  let svc: typeof import("@/lib/skills/service");
  let q: typeof import("@/lib/skills/queries");
  let pool: typeof import("@/lib/db").pool;
  const run = randomUUID().slice(0, 8);
  const createdGroups: string[] = [];

  async function newUser(name: string) {
    const { rows } = await pool.query(
      "INSERT INTO users (username, email, email_verified) VALUES ($1, $2, true) RETURNING id",
      [`${name}-${run}`, `${name}-${run}@skills-test.invalid`],
    );
    return rows[0].id as string;
  }

  /** A group owned by `owner` with `others` joined as members. */
  async function newGroup(owner: string, ...others: string[]) {
    const g = await groups.createGroup(owner, { name: "Skills", description: null, isPrivate: true });
    createdGroups.push(g);
    const { token } = await groups.createInvite(owner, g);
    for (const u of others) await groups.acceptInvite(u, token);
    return g;
  }

  const skillsOf = async (g: string, u: string) =>
    ((await q.listGroupMemberSkills(g)).get(u) ?? []).map((s) => `${s.name}:${s.level}`);

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    groups = await import("@/lib/groups/service");
    svc = await import("@/lib/skills/service");
    q = await import("@/lib/skills/queries");
    pool = (await import("@/lib/db")).pool;
  });

  afterAll(async () => {
    if (!pool) return;
    if (createdGroups.length) {
      await pool.query("DELETE FROM groups WHERE id = ANY($1::uuid[])", [createdGroups]);
    }
    await pool.query("DELETE FROM skills WHERE name LIKE $1", [`%${run}`]);
    await pool.query("DELETE FROM users WHERE email LIKE $1", [`%-${run}@skills-test.invalid`]);
    await pool.end();
  });

  it("has the seeded catalog", async () => {
    expect(await q.listSkillNames()).toEqual(expect.arrayContaining(["React", "PostgreSQL", "UI design"]));
  });

  it("lets members add their own skills, reusing catalog names ignoring case", async () => {
    const owner = await newUser("own");
    const g = await newGroup(owner);
    const before = (await q.listSkillNames()).length;

    await svc.setMemberSkill(owner, g, owner, "react", 3);
    expect(await skillsOf(g, owner)).toEqual(["React:3"]); // catalog spelling kept
    expect((await q.listSkillNames()).length).toBe(before); // nothing new

    await svc.setMemberSkill(owner, g, owner, `Elixir ${run}`, 2);
    expect(await q.listSkillNames()).toContain(`Elixir ${run}`);
  });

  it("changes the level when the skill is added again", async () => {
    const owner = await newUser("lvl");
    const g = await newGroup(owner);
    await svc.setMemberSkill(owner, g, owner, "Go", 2);
    await svc.setMemberSkill(owner, g, owner, "GO", 5);
    expect(await skillsOf(g, owner)).toEqual(["Go:5"]);
  });

  it("lets owners edit anyone's skills, but not admins or other members (D22)", async () => {
    const owner = await newUser("perm-o");
    const admin = await newUser("perm-a");
    const member = await newUser("perm-m");
    const g = await newGroup(owner, admin, member);
    await groups.changeRole(owner, g, admin, "ADMIN");

    await svc.setMemberSkill(member, g, member, "Python", 2);
    await svc.setMemberSkill(owner, g, member, "Python", 4);
    expect(await skillsOf(g, member)).toEqual(["Python:4"]);

    await expect(svc.setMemberSkill(admin, g, member, "Rust", 3)).rejects.toThrow(/Only the member and the group's owners/);
    await expect(svc.setMemberSkill(member, g, owner, "Rust", 3)).rejects.toThrow(/Only the member/);
    const python = (await q.listGroupMemberSkills(g)).get(member)![0].skillId;
    await expect(svc.removeMemberSkill(admin, g, member, python)).rejects.toThrow(/Only the member/);

    await svc.removeMemberSkill(owner, g, member, python);
    expect(await skillsOf(g, member)).toEqual([]);
  });

  it("hides the group from non-members and refuses former members as targets", async () => {
    const owner = await newUser("nm-o");
    const stranger = await newUser("nm-s");
    const g = await newGroup(owner);
    await expect(svc.setMemberSkill(stranger, g, stranger, "Go", 1)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(svc.setMemberSkill(owner, g, stranger, "Go", 1)).rejects.toThrow(/isn't a member/);
  });

  it(`limits a member to ${30} skills per group`, async () => {
    const owner = await newUser("lim");
    const g = await newGroup(owner);
    for (let i = 0; i < 30; i++) await svc.setMemberSkill(owner, g, owner, `S${i} ${run}`, 1);
    await expect(svc.setMemberSkill(owner, g, owner, `S30 ${run}`, 1)).rejects.toThrow(/at most 30/);
    await svc.setMemberSkill(owner, g, owner, `S0 ${run}`, 5); // changing a level still works
  });

  it("keeps skills per group", async () => {
    const owner = await newUser("pg");
    const g1 = await newGroup(owner);
    const g2 = await newGroup(owner);
    await svc.setMemberSkill(owner, g1, owner, "React", 4);
    expect(await skillsOf(g2, owner)).toEqual([]);
  });

  it("hides skills while a member is away and brings them back when they rejoin (D25)", async () => {
    const owner = await newUser("rj-o");
    const member = await newUser("rj-m");
    const g = await newGroup(owner, member);
    await svc.setMemberSkill(member, g, member, "SQL", 3);

    await groups.leaveGroup(member, g);
    expect(await skillsOf(g, member)).toEqual([]);
    const { token } = await groups.createInvite(owner, g);
    await groups.acceptInvite(member, token);
    expect(await skillsOf(g, member)).toEqual(["SQL:3"]);
  });

  it("removes skills with the group", async () => {
    const owner = await newUser("del");
    const g = await newGroup(owner);
    await svc.setMemberSkill(owner, g, owner, "Docker", 2);
    await groups.deleteGroup(owner, g, "Skills");
    const { rows } = await pool.query("SELECT count(*)::int AS n FROM group_member_skills WHERE group_id = $1", [g]);
    expect(rows[0].n).toBe(0);
  });
});
