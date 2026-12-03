import { describe, expect, it } from "vitest";
import { groupRole } from "@/db/schema";
import {
  canDeleteGroup,
  canManageGroup,
  GROUP_ROLES,
  type GroupRole,
  hasRole,
  leaveError,
  removeError,
  roleChangeError,
  suggestGroupKey,
} from "@/lib/groups/rules";

const m = (userId: string, role: GroupRole) => ({ userId, role });

describe("roles", () => {
  it("match the database enum, in order", () => {
    expect(GROUP_ROLES).toEqual(groupRole.enumValues);
  });

  it("satisfy themselves and every lower role only", () => {
    expect(hasRole("OWNER", "ADMIN")).toBe(true);
    expect(hasRole("ADMIN", "USER")).toBe(true);
    expect(hasRole("USER", "USER")).toBe(true);
    expect(hasRole("USER", "ADMIN")).toBe(false);
    expect(hasRole("ADMIN", "OWNER")).toBe(false);
  });

  it("let admins and owners manage the group, and only owners delete it", () => {
    expect([canManageGroup("USER"), canManageGroup("ADMIN"), canManageGroup("OWNER")]).toEqual([
      false,
      true,
      true,
    ]);
    expect([canDeleteGroup("USER"), canDeleteGroup("ADMIN"), canDeleteGroup("OWNER")]).toEqual([
      false,
      false,
      true,
    ]);
  });
});

describe("roleChangeError", () => {
  it("forbids members from changing roles", () => {
    expect(roleChangeError(m("a", "USER"), m("b", "USER"), "ADMIN", 1)).toMatch(/Only admins/);
  });

  it("lets admins switch members between member and admin", () => {
    expect(roleChangeError(m("a", "ADMIN"), m("b", "USER"), "ADMIN", 1)).toBeNull();
    expect(roleChangeError(m("a", "ADMIN"), m("b", "ADMIN"), "USER", 1)).toBeNull();
    expect(roleChangeError(m("a", "ADMIN"), m("a", "ADMIN"), "USER", 1)).toBeNull(); // self
  });

  it("stops admins from creating owners or touching owners", () => {
    expect(roleChangeError(m("a", "ADMIN"), m("b", "USER"), "OWNER", 1)).toMatch(/make someone an owner/);
    expect(roleChangeError(m("a", "ADMIN"), m("b", "OWNER"), "USER", 2)).toMatch(/owner's role/);
  });

  it("lets owners promote anyone to owner", () => {
    expect(roleChangeError(m("a", "OWNER"), m("b", "USER"), "OWNER", 1)).toBeNull();
  });

  it("never leaves a group without an owner", () => {
    expect(roleChangeError(m("a", "OWNER"), m("a", "OWNER"), "ADMIN", 1)).toMatch(/at least one owner/);
    expect(roleChangeError(m("a", "OWNER"), m("a", "OWNER"), "ADMIN", 2)).toBeNull();
    expect(roleChangeError(m("a", "OWNER"), m("b", "OWNER"), "USER", 2)).toBeNull();
  });
});

describe("removeError", () => {
  it("sends people who remove themselves to Leave", () => {
    expect(removeError(m("a", "OWNER"), m("a", "OWNER"))).toMatch(/Leave group/);
  });

  it("forbids members from removing anyone", () => {
    expect(removeError(m("a", "USER"), m("b", "USER"))).toMatch(/Only admins/);
  });

  it("lets admins remove members and admins, but not owners", () => {
    expect(removeError(m("a", "ADMIN"), m("b", "USER"))).toBeNull();
    expect(removeError(m("a", "ADMIN"), m("b", "ADMIN"))).toBeNull();
    expect(removeError(m("a", "ADMIN"), m("b", "OWNER"))).toMatch(/Only an owner/);
  });

  it("lets owners remove anyone else, including other owners", () => {
    expect(removeError(m("a", "OWNER"), m("b", "OWNER"))).toBeNull();
  });
});

describe("leaveError", () => {
  it("stops the last owner from leaving", () => {
    expect(leaveError(m("a", "OWNER"), 1)).toMatch(/only owner/);
    expect(leaveError(m("a", "OWNER"), 2)).toBeNull();
  });

  it("lets everyone else leave", () => {
    expect(leaveError(m("a", "ADMIN"), 1)).toBeNull();
    expect(leaveError(m("a", "USER"), 1)).toBeNull();
  });
});

describe("suggestGroupKey", () => {
  it.each([
    ["Website Relaunch", "WR"],
    ["Tailor", "TAI"],
    ["my cool team project x", "MCTP"],
    ["Équipe Été", "EE"],
    ["web-app v2", "WAV"],
    ["Q", "GRP"],
    ["日本語チーム", "GRP"],
    ["", "GRP"],
  ])("%s -> %s", (name, key) => {
    expect(suggestGroupKey(name)).toBe(key);
  });
});
