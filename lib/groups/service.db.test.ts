import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Database tests for the group services. They run only when TEST_DATABASE_URL
// points at a disposable, migrated database, and only touch rows they create
// (users with emails ending in @groups-test.invalid, and those users' groups).
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("group services (database)", () => {
  let svc: typeof import("@/lib/groups/service");
  let q: typeof import("@/lib/groups/queries");
  let pool: typeof import("@/lib/db").pool;
  const run = randomUUID().slice(0, 8);
  const createdGroups: string[] = [];

  async function newUser(name: string) {
    const { rows } = await pool.query(
      "INSERT INTO users (username, email, email_verified) VALUES ($1, $2, true) RETURNING id",
      [`${name}-${run}`, `${name}-${run}@groups-test.invalid`],
    );
    return rows[0].id as string;
  }

  async function newGroup(ownerId: string, overrides: Partial<{ isPrivate: boolean }> = {}) {
    const id = await svc.createGroup(ownerId, {
      name: `Group ${randomUUID().slice(0, 6)}`,
      description: null,
      isPrivate: overrides.isPrivate ?? true,
    });
    createdGroups.push(id);
    return id;
  }

  const role = async (groupId: string, userId: string) =>
    (await q.getGroupForMember(groupId, userId))?.role ?? null;

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    svc = await import("@/lib/groups/service");
    q = await import("@/lib/groups/queries");
    pool = (await import("@/lib/db")).pool;
  });

  afterAll(async () => {
    if (!pool) return;
    if (createdGroups.length) {
      await pool.query("DELETE FROM groups WHERE id = ANY($1::uuid[])", [createdGroups]);
    }
    await pool.query("DELETE FROM users WHERE email LIKE $1", [`%-${run}@groups-test.invalid`]);
    await pool.end();
  });

  it("makes the creator the owner", async () => {
    const alice = await newUser("alice");
    const g = await newGroup(alice);
    expect(await role(g, alice)).toBe("OWNER");
    expect((await q.listMyGroups(alice)).map((x) => x.id)).toContain(g);
  });

  it("joins through an invite link, once, and rejects revoked links", async () => {
    const owner = await newUser("inv-owner");
    const guest = await newUser("inv-guest");
    const g = await newGroup(owner);

    const { token } = await svc.createInvite(owner, g);
    expect(await svc.acceptInvite(guest, token)).toBe(g);
    expect(await svc.acceptInvite(guest, token)).toBe(g); // idempotent
    expect(await role(g, guest)).toBe("USER");
    expect((await q.listMembers(g)).length).toBe(2);

    const [invite] = await q.listActiveInvites(g);
    await svc.revokeInvite(owner, g, invite.id);
    const other = await newUser("inv-late");
    await expect(svc.acceptInvite(other, token)).rejects.toThrow(/invalid or has expired/);
  });

  it("rejects expired invite links", async () => {
    const owner = await newUser("exp-owner");
    const g = await newGroup(owner);
    const { token } = await svc.createInvite(owner, g);
    await pool.query("UPDATE group_invites SET expires_at = now() - interval '1 second' WHERE group_id = $1", [g]);
    await expect(svc.acceptInvite(await newUser("exp-guest"), token)).rejects.toThrow(/expired/);
  });

  it("only lets admins and owners create invites", async () => {
    const owner = await newUser("perm-owner");
    const member = await newUser("perm-member");
    const g = await newGroup(owner);
    await svc.acceptInvite(member, (await svc.createInvite(owner, g)).token);
    await expect(svc.createInvite(member, g)).rejects.toThrow(/Only admins and owners/);
  });

  it("hides groups from non-members", async () => {
    const owner = await newUser("hide-owner");
    const stranger = await newUser("hide-stranger");
    const g = await newGroup(owner);
    expect(await q.getGroupForMember(g, stranger)).toBeNull();
    await expect(svc.createInvite(stranger, g)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(svc.joinPublicGroup(stranger, g)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("lets anyone join a public group, and lists it until they do", async () => {
    const owner = await newUser("pub-owner");
    const visitor = await newUser("pub-visitor");
    const g = await newGroup(owner, { isPrivate: false });
    expect((await q.listPublicGroups(visitor, 500)).map((x) => x.id)).toContain(g);
    await svc.joinPublicGroup(visitor, g);
    expect(await role(g, visitor)).toBe("USER");
    expect((await q.listPublicGroups(visitor, 500)).map((x) => x.id)).not.toContain(g);
  });

  it("keeps at least one owner (D8)", async () => {
    const owner = await newUser("last-owner");
    const g = await newGroup(owner);
    await expect(svc.leaveGroup(owner, g)).rejects.toThrow(/only owner/);
    await expect(svc.changeRole(owner, g, owner, "ADMIN")).rejects.toThrow(/at least one owner/);
  });

  it("never ends with zero owners when two owners leave at the same time", async () => {
    const a = await newUser("race-a");
    const b = await newUser("race-b");
    const g = await newGroup(a);
    await svc.acceptInvite(b, (await svc.createInvite(a, g)).token);
    await svc.changeRole(a, g, b, "OWNER");

    const results = await Promise.allSettled([svc.leaveGroup(a, g), svc.leaveGroup(b, g)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const owners = (await q.listMembers(g)).filter((x) => x.role === "OWNER");
    expect(owners).toHaveLength(1);
  });

  it("deactivates on leave, and rejoining starts over as a member (D13)", async () => {
    const owner = await newUser("rj-owner");
    const admin = await newUser("rj-admin");
    const g = await newGroup(owner);
    const { token } = await svc.createInvite(owner, g);
    await svc.acceptInvite(admin, token);
    await svc.changeRole(owner, g, admin, "ADMIN");
    await svc.setQualificationScore(owner, g, admin, 80);

    await svc.leaveGroup(admin, g);
    expect(await role(g, admin)).toBeNull();
    const { rows } = await pool.query(
      "SELECT left_at FROM group_memberships WHERE group_id = $1 AND user_id = $2",
      [g, admin],
    );
    expect(rows[0].left_at).not.toBeNull(); // kept, not deleted

    await svc.acceptInvite(admin, token);
    expect(await role(g, admin)).toBe("USER");
    expect((await q.listMembers(g)).find((x) => x.userId === admin)?.qualificationScore).toBe(80);
  });

  it("enforces who can remove whom", async () => {
    const owner = await newUser("rm-owner");
    const admin = await newUser("rm-admin");
    const member = await newUser("rm-member");
    const g = await newGroup(owner);
    const { token } = await svc.createInvite(owner, g);
    await svc.acceptInvite(admin, token);
    await svc.acceptInvite(member, token);
    await svc.changeRole(owner, g, admin, "ADMIN");

    await expect(svc.removeMember(member, g, admin)).rejects.toThrow(/Only admins/);
    await expect(svc.removeMember(admin, g, owner)).rejects.toThrow(/Only an owner/);
    await svc.removeMember(admin, g, member);
    expect(await role(g, member)).toBeNull();
  });

  it("only lets admins edit settings and set scores", async () => {
    const owner = await newUser("set-owner");
    const member = await newUser("set-member");
    const g = await newGroup(owner);
    await svc.acceptInvite(member, (await svc.createInvite(owner, g)).token);

    const input = { name: "Renamed", description: "x", isPrivate: false, membersCanCreateTasks: true };
    await expect(svc.updateGroup(member, g, input)).rejects.toThrow(/Only admins and owners/);
    await expect(svc.setQualificationScore(member, g, owner, 50)).rejects.toThrow(/Only admins and owners/);

    await svc.updateGroup(owner, g, input);
    const after = await q.getGroupForMember(g, owner);
    expect(after).toMatchObject({ name: "Renamed", description: "x", isPrivate: false, membersCanCreateTasks: true });
  });

  it("lets the only member delete the group instead of leaving, unless someone joined (D26)", async () => {
    const owner = await newUser("sole-o");
    const g = await newGroup(owner);
    const name = (await q.getGroupForMember(g, owner))!.name;

    const guest = await newUser("sole-g");
    await svc.acceptInvite(guest, (await svc.createInvite(owner, g)).token);
    await expect(svc.deleteGroup(owner, g, name, { onlyIfSoleMember: true })).rejects.toThrow(
      /Someone else has joined/,
    );

    await svc.removeMember(owner, g, guest); // back to one active member
    await svc.deleteGroup(owner, g, name, { onlyIfSoleMember: true });
    expect(await q.getGroupForMember(g, owner)).toBeNull();
  });

  it("deletes a group only for an owner who types its exact name (D17)", async () => {
    const owner = await newUser("del-owner");
    const admin = await newUser("del-admin");
    const g = await newGroup(owner);
    await svc.acceptInvite(admin, (await svc.createInvite(owner, g)).token);
    await svc.changeRole(owner, g, admin, "ADMIN");
    const name = (await q.getGroupForMember(g, owner))!.name;

    await expect(svc.deleteGroup(admin, g, name)).rejects.toThrow(/Only an owner/);
    await expect(svc.deleteGroup(owner, g, "wrong")).rejects.toThrow(/doesn't match/);
    await svc.deleteGroup(owner, g, name);
    expect(await q.getGroupForMember(g, owner)).toBeNull();
    const { rows } = await pool.query("SELECT count(*)::int AS n FROM group_memberships WHERE group_id = $1", [g]);
    expect(rows[0].n).toBe(0); // cascaded
  });
});
