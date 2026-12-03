import { describe, expect, it } from "vitest";
import { inviteExpiry, inviteState } from "@/lib/groups/invites";
import {
  createGroupSchema,
  qualificationScoreSchema,
  updateGroupSchema,
} from "@/lib/groups/schemas";

describe("createGroupSchema", () => {
  it("normalizes form input", () => {
    expect(
      createGroupSchema.parse({ name: "  Web Team ", description: "  ", key: " wt ", isPrivate: "on" }),
    ).toEqual({ name: "Web Team", description: null, key: "WT", isPrivate: true });
  });

  it("treats a missing checkbox as unchecked", () => {
    expect(createGroupSchema.parse({ name: "A", description: "", key: "AB", isPrivate: null }).isPrivate).toBe(
      false,
    );
  });

  it.each(["A", "ABCDEFG", "A1", "AB-C", ""])("rejects the key %j", (key) => {
    expect(createGroupSchema.safeParse({ name: "A", description: "", key, isPrivate: null }).success).toBe(false);
  });

  it("rejects a blank name", () => {
    expect(createGroupSchema.safeParse({ name: "   ", description: "", key: "AB", isPrivate: null }).success).toBe(
      false,
    );
  });

  it("adds the task-creation switch for settings", () => {
    expect(
      updateGroupSchema.parse({
        name: "A",
        description: "",
        key: "AB",
        isPrivate: null,
        membersCanCreateTasks: "on",
      }).membersCanCreateTasks,
    ).toBe(true);
  });
});

describe("qualificationScoreSchema", () => {
  it("accepts 0–100 and blank", () => {
    expect(qualificationScoreSchema.parse("0")).toBe(0);
    expect(qualificationScoreSchema.parse(" 100 ")).toBe(100);
    expect(qualificationScoreSchema.parse("")).toBeNull();
  });

  it.each(["-1", "101", "50.5", "abc"])("rejects %j", (v) => {
    expect(qualificationScoreSchema.safeParse(v).success).toBe(false);
  });
});

describe("invites", () => {
  it("expire after 7 days", () => {
    const now = new Date("2026-01-01T00:00:00Z");
    expect(inviteExpiry(now).toISOString()).toBe("2026-01-08T00:00:00.000Z");
  });

  it("report their state", () => {
    const now = new Date("2026-01-05T00:00:00Z");
    const expiresAt = new Date("2026-01-08T00:00:00Z");
    expect(inviteState({ expiresAt, revokedAt: null }, now)).toBe("valid");
    expect(inviteState({ expiresAt, revokedAt: now }, now)).toBe("revoked");
    expect(inviteState({ expiresAt: now, revokedAt: null }, now)).toBe("expired");
  });
});
