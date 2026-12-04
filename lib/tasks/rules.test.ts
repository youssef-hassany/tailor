import { describe, expect, it } from "vitest";
import { taskPriority, taskStatus } from "@/db/schema";
import {
  assignError,
  canChangeStatus,
  canCreateTask,
  canDeleteTask,
  canEditTask,
  moveTo,
  statusAfterAssign,
  statusError,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from "@/lib/tasks/rules";
import { taskInputSchema } from "@/lib/tasks/schemas";

const owner = { userId: "o", role: "OWNER" as const };
const admin = { userId: "a", role: "ADMIN" as const };
const member = { userId: "m", role: "USER" as const };

describe("enums", () => {
  it("match the database, in order", () => {
    expect(TASK_STATUSES).toEqual(taskStatus.enumValues);
    expect(TASK_PRIORITIES).toEqual(taskPriority.enumValues);
  });
});

describe("permissions", () => {
  it("let admins create tasks, and members only when the group allows it (D9)", () => {
    expect(canCreateTask("ADMIN", false)).toBe(true);
    expect(canCreateTask("USER", false)).toBe(false);
    expect(canCreateTask("USER", true)).toBe(true);
  });

  it("let the creator, admins and owners edit (D30)", () => {
    expect(canEditTask(member, { createdBy: "m" })).toBe(true);
    expect(canEditTask(member, { createdBy: "x" })).toBe(false);
    expect(canEditTask(admin, { createdBy: "x" })).toBe(true);
    expect(canEditTask(owner, { createdBy: null })).toBe(true);
  });

  it("let only admins and owners delete (D30)", () => {
    expect([canDeleteTask("USER"), canDeleteTask("ADMIN"), canDeleteTask("OWNER")]).toEqual([false, true, true]);
  });

  it("let the assignee, admins and owners change status (D29)", () => {
    expect(canChangeStatus(member, { assignedTo: "m" })).toBe(true);
    expect(canChangeStatus(member, { assignedTo: "x" })).toBe(false);
    expect(canChangeStatus(member, { assignedTo: null })).toBe(false);
    expect(canChangeStatus(admin, { assignedTo: null })).toBe(true);
  });
});

describe("assignError (D28)", () => {
  const open = { assignedTo: null, status: "TODO" as const };

  it("lets admins and owners assign anyone, or unassign", () => {
    expect(assignError(admin, open, "x")).toBeNull();
    expect(assignError(owner, { assignedTo: "x", status: "IN_PROGRESS" }, null)).toBeNull();
  });

  it("lets a member take an unassigned task, and give back their own", () => {
    expect(assignError(member, open, "m")).toBeNull();
    expect(assignError(member, { assignedTo: "m", status: "ASSIGNED" }, null)).toBeNull();
  });

  it("stops members from assigning others or taking someone's task", () => {
    expect(assignError(member, open, "x")).toMatch(/Only admins/);
    expect(assignError(member, { assignedTo: "x", status: "ASSIGNED" }, "m")).toMatch(/Someone else is on this task/);
    expect(assignError(member, { assignedTo: "x", status: "ASSIGNED" }, null)).toMatch(/Only admins/);
  });

  it("stops members from taking a closed task", () => {
    expect(assignError(member, { assignedTo: null, status: "CANCELLED" }, "m")).toMatch(/closed/);
  });
});

describe("statusError (D29)", () => {
  it("needs an assignee past To do, except to cancel", () => {
    expect(statusError({ assignedTo: null }, "IN_PROGRESS")).toMatch(/Assign someone/);
    expect(statusError({ assignedTo: null }, "DONE")).toMatch(/Assign someone/);
    expect(statusError({ assignedTo: null }, "TODO")).toBeNull();
    expect(statusError({ assignedTo: null }, "CANCELLED")).toBeNull();
    expect(statusError({ assignedTo: "m" }, "TESTING")).toBeNull();
  });
});

describe("moveTo", () => {
  const t0 = new Date("2026-01-01T00:00:00Z");
  const t1 = new Date("2026-01-02T00:00:00Z");
  const fresh = { status: "ASSIGNED" as const, startedAt: null, completedAt: null };

  it("records when work first starts, and keeps it", () => {
    const started = moveTo(fresh, "IN_PROGRESS", t0);
    expect(started.startedAt).toEqual(t0);
    expect(moveTo({ ...started, status: "IN_PROGRESS" }, "ASSIGNED", t1).startedAt).toEqual(t0);
  });

  it("records completion, and clears it when reopened", () => {
    const done = moveTo({ ...fresh, status: "TESTING" }, "DONE", t1);
    expect(done.completedAt).toEqual(t1);
    expect(moveTo({ ...done }, "DONE", t0).completedAt).toEqual(t1); // unchanged
    expect(moveTo({ ...done }, "IN_PROGRESS", t0).completedAt).toBeNull();
  });
});

describe("statusAfterAssign", () => {
  it("moves To do to Assigned when someone is assigned (D12)", () => {
    expect(statusAfterAssign("TODO", "m")).toBe("ASSIGNED");
    expect(statusAfterAssign("IN_PROGRESS", "m")).toBe("IN_PROGRESS");
  });

  it("sends unfinished tasks back to To do when unassigned (D29)", () => {
    expect(statusAfterAssign("ASSIGNED", null)).toBe("TODO");
    expect(statusAfterAssign("IN_REVIEW", null)).toBe("TODO");
  });

  it("keeps finished tasks as they are", () => {
    expect(statusAfterAssign("DONE", null)).toBe("DONE");
    expect(statusAfterAssign("CANCELLED", null)).toBe("CANCELLED");
  });
});

describe("taskInputSchema (D27)", () => {
  const blank = { title: "Fix login", description: "", priority: "", difficulty: "", estimatedHours: "", deadline: "" };

  it("needs only a title; priority defaults to Medium", () => {
    expect(taskInputSchema.parse(blank)).toEqual({
      title: "Fix login",
      description: null,
      priority: "MEDIUM",
      difficulty: null,
      estimatedHours: null,
      deadline: null,
    });
  });

  it("parses the optional fields", () => {
    expect(
      taskInputSchema.parse({ ...blank, priority: "URGENT", difficulty: "4", estimatedHours: "2.25", deadline: "2026-02-01" }),
    ).toMatchObject({ priority: "URGENT", difficulty: 4, estimatedHours: 2.3, deadline: "2026-02-01" });
  });

  it.each([
    ["title", "   "],
    ["priority", "SOON"],
    ["difficulty", "6"],
    ["difficulty", "2.5"],
    ["estimatedHours", "0"],
    ["estimatedHours", "abc"],
    ["deadline", "2026-13-01"],
  ])("rejects %s = %j", (field, value) => {
    expect(taskInputSchema.safeParse({ ...blank, [field]: value }).success).toBe(false);
  });
});
