import { describe, expect, it } from "vitest";
import { canEditSkills, levelLabel, normalizeSkillName } from "@/lib/skills/rules";
import { skillLevelSchema, skillNameSchema } from "@/lib/skills/schemas";

describe("canEditSkills", () => {
  it("lets members edit their own skills, whatever their role", () => {
    expect(canEditSkills({ userId: "a", role: "USER" }, "a")).toBe(true);
    expect(canEditSkills({ userId: "a", role: "ADMIN" }, "a")).toBe(true);
  });

  it("lets owners edit anyone's skills", () => {
    expect(canEditSkills({ userId: "a", role: "OWNER" }, "b")).toBe(true);
  });

  it("doesn't let admins or members edit other people's skills", () => {
    expect(canEditSkills({ userId: "a", role: "ADMIN" }, "b")).toBe(false);
    expect(canEditSkills({ userId: "a", role: "USER" }, "b")).toBe(false);
  });
});

describe("skill names", () => {
  it("are trimmed and have their spaces collapsed, keeping case", () => {
    expect(normalizeSkillName("  React   Native \n")).toBe("React Native");
  });

  it("must be 1-40 characters after trimming", () => {
    expect(skillNameSchema.parse("  Go ")).toBe("Go");
    expect(skillNameSchema.safeParse("   ").success).toBe(false);
    expect(skillNameSchema.safeParse("x".repeat(41)).success).toBe(false);
    expect(skillNameSchema.safeParse("x".repeat(40)).success).toBe(true);
  });
});

describe("skill levels", () => {
  it("accept 1-5 from a form", () => {
    expect(skillLevelSchema.parse("1")).toBe(1);
    expect(skillLevelSchema.parse("5")).toBe(5);
  });

  it.each(["0", "6", "2.5", "", "abc"])("reject %j", (v) => {
    expect(skillLevelSchema.safeParse(v).success).toBe(false);
  });

  it("have labels", () => {
    expect(levelLabel(1)).toBe("Beginner");
    expect(levelLabel(5)).toBe("Expert");
  });
});
