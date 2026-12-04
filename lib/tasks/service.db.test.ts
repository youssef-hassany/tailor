import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Database tests for task services. Run only when TEST_DATABASE_URL points at
// a disposable, migrated database; only touch rows they create.
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("tasks (database)", () => {
  let groups: typeof import("@/lib/groups/service");
  let svc: typeof import("@/lib/tasks/service");
  let q: typeof import("@/lib/tasks/queries");
  let pool: typeof import("@/lib/db").pool;
  const run = randomUUID().slice(0, 8);
  const createdGroups: string[] = [];
  const blank = { description: null, priority: "MEDIUM" as const, difficulty: null, estimatedHours: null, deadline: null };

  async function newUser(name: string) {
    const { rows } = await pool.query(
      "INSERT INTO users (username, email, email_verified) VALUES ($1, $2, true) RETURNING id",
      [`${name}-${run}`, `${name}-${run}@tasks-test.invalid`],
    );
    return rows[0].id as string;
  }

  /** Owner, an admin and a member in a new group. */
  async function team() {
    const [owner, admin, member, other] = await Promise.all(["o", "a", "m", "x"].map((n) => newUser(`${n}${randomUUID().slice(0, 4)}`)));
    const g = await groups.createGroup(owner, { name: "Tasks", description: null, isPrivate: true });
    createdGroups.push(g);
    const { token } = await groups.createInvite(owner, g);
    for (const u of [admin, member, other]) await groups.acceptInvite(u, token);
    await groups.changeRole(owner, g, admin, "ADMIN");
    return { g, owner, admin, member, other };
  }

  const taskByNumber = async (g: string, n: number) => (await q.listBoardTasks(g)).find((t) => t.number === n)!;

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    groups = await import("@/lib/groups/service");
    svc = await import("@/lib/tasks/service");
    q = await import("@/lib/tasks/queries");
    pool = (await import("@/lib/db")).pool;
  });

  afterAll(async () => {
    if (!pool) return;
    if (createdGroups.length) await pool.query("DELETE FROM groups WHERE id = ANY($1::uuid[])", [createdGroups]);
    await pool.query("DELETE FROM users WHERE email LIKE $1", [`%-${run}@tasks-test.invalid`]);
    await pool.end();
  });

  it("numbers tasks per group, without reusing numbers after a delete", async () => {
    const { g, owner } = await team();
    expect(await svc.createTask(owner, g, { ...blank, title: "One" })).toBe(1);
    expect(await svc.createTask(owner, g, { ...blank, title: "Two" })).toBe(2);
    await svc.deleteTask(owner, g, (await taskByNumber(g, 2)).id);
    expect(await svc.createTask(owner, g, { ...blank, title: "Three" })).toBe(3);

    const other = await team();
    expect(await svc.createTask(other.owner, other.g, { ...blank, title: "First" })).toBe(1);
  });

  it("gives unique numbers to tasks created at the same time", async () => {
    const { g, owner } = await team();
    const numbers = await Promise.all(
      Array.from({ length: 8 }, (_, i) => svc.createTask(owner, g, { ...blank, title: `T${i}` })),
    );
    expect([...numbers].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("lets members create tasks only when the group allows it (D9)", async () => {
    const { g, owner, member } = await team();
    await expect(svc.createTask(member, g, { ...blank, title: "x" })).rejects.toThrow(/Only admins and owners can create/);
    await groups.updateGroup(owner, g, { name: "Tasks", description: null, isPrivate: true, membersCanCreateTasks: true });
    await expect(svc.createTask(member, g, { ...blank, title: "x" })).resolves.toBe(1);
  });

  it("assigns at creation and moves To do to Assigned (D12)", async () => {
    const { g, owner, member } = await team();
    await svc.createTask(owner, g, { ...blank, title: "x" }, member);
    expect(await taskByNumber(g, 1)).toMatchObject({ assignedTo: member, status: "ASSIGNED" });
  });

  it("refuses assignees from outside the group", async () => {
    const { g, owner } = await team();
    const stranger = await newUser("stranger");
    await expect(svc.createTask(owner, g, { ...blank, title: "x" }, stranger)).rejects.toThrow(/must be a member/);
    // The database enforces it too, through the membership foreign key.
    await expect(
      pool.query("INSERT INTO tasks (group_id, number, title, assigned_to) VALUES ($1, 99, 'x', $2)", [g, stranger]),
    ).rejects.toThrow(/tasks_assigned_to_membership_fk/);
  });

  it("lets members take an open task and give it back, but not assign others (D28)", async () => {
    const { g, owner, member, other } = await team();
    await svc.createTask(owner, g, { ...blank, title: "x" });
    const t = await taskByNumber(g, 1);

    await expect(svc.assignTask(member, g, t.id, other)).rejects.toThrow(/Only admins/);
    await svc.assignTask(member, g, t.id, member);
    expect(await taskByNumber(g, 1)).toMatchObject({ assignedTo: member, status: "ASSIGNED" });
    await expect(svc.assignTask(other, g, t.id, other)).rejects.toThrow(/Someone else is on this task/);
    await svc.assignTask(member, g, t.id, null);
    expect(await taskByNumber(g, 1)).toMatchObject({ assignedTo: null, status: "TODO" });
  });

  it("moves status with the D29 rules and lifecycle timestamps", async () => {
    const { g, owner, admin, member, other } = await team();
    await svc.createTask(owner, g, { ...blank, title: "x" });
    const { id } = await taskByNumber(g, 1);

    await expect(svc.changeTaskStatus(admin, g, id, "IN_PROGRESS")).rejects.toThrow(/Assign someone/);
    await svc.changeTaskStatus(admin, g, id, "CANCELLED"); // allowed unassigned
    await svc.changeTaskStatus(admin, g, id, "TODO"); // reopen

    await svc.assignTask(admin, g, id, member);
    await expect(svc.changeTaskStatus(other, g, id, "IN_PROGRESS")).rejects.toThrow(/Only the assignee/);
    await svc.changeTaskStatus(member, g, id, "IN_PROGRESS");
    await svc.changeTaskStatus(member, g, id, "DONE");
    const done = await taskByNumber(g, 1);
    expect(done.startedAt).not.toBeNull();
    expect(done.completedAt).not.toBeNull();

    await svc.changeTaskStatus(member, g, id, "IN_REVIEW"); // reopen
    expect((await taskByNumber(g, 1)).completedAt).toBeNull();
  });

  it("lets the creator, admins and owners edit, and only admins and owners delete (D30)", async () => {
    const { g, owner, member, other } = await team();
    await groups.updateGroup(owner, g, { name: "Tasks", description: null, isPrivate: true, membersCanCreateTasks: true });
    await svc.createTask(member, g, { ...blank, title: "Mine" });
    const { id } = await taskByNumber(g, 1);

    await svc.updateTask(member, g, id, { ...blank, title: "Mine, edited", priority: "URGENT" });
    expect(await taskByNumber(g, 1)).toMatchObject({ title: "Mine, edited", priority: "URGENT" });
    await expect(svc.updateTask(other, g, id, { ...blank, title: "no" })).rejects.toThrow(/creator, admins and owners/);
    await expect(svc.deleteTask(member, g, id)).rejects.toThrow(/Only admins and owners can delete/);
    await svc.deleteTask(owner, g, id);
    expect(await q.listBoardTasks(g)).toEqual([]);
  });

  it("hides tasks of other groups", async () => {
    const a = await team();
    const b = await team();
    await svc.createTask(a.owner, a.g, { ...blank, title: "x" });
    const { id } = await taskByNumber(a.g, 1);
    await expect(svc.changeTaskStatus(b.owner, b.g, id, "CANCELLED")).rejects.toThrow(/Task not found/);
    await expect(svc.changeTaskStatus(b.owner, a.g, id, "CANCELLED")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("unassigns unfinished tasks when someone leaves, keeping finished ones (D13)", async () => {
    const { g, owner, member } = await team();
    for (const title of ["open", "working", "done"]) await svc.createTask(owner, g, { ...blank, title }, member);
    await svc.changeTaskStatus(member, g, (await taskByNumber(g, 2)).id, "IN_PROGRESS");
    await svc.changeTaskStatus(member, g, (await taskByNumber(g, 3)).id, "DONE");

    await groups.leaveGroup(member, g);
    expect(await taskByNumber(g, 1)).toMatchObject({ assignedTo: null, status: "TODO" });
    expect(await taskByNumber(g, 2)).toMatchObject({ assignedTo: null, status: "TODO" });
    expect(await taskByNumber(g, 3)).toMatchObject({ assignedTo: member, status: "DONE", assigneeName: expect.any(String) });
  });

  it("deletes tasks with the group", async () => {
    const { g, owner } = await team();
    await svc.createTask(owner, g, { ...blank, title: "x" });
    await groups.deleteGroup(owner, g, "Tasks");
    const { rows } = await pool.query("SELECT count(*)::int AS n FROM tasks WHERE group_id = $1", [g]);
    expect(rows[0].n).toBe(0);
  });
});
