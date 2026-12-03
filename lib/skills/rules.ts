import type { GroupRole } from "@/lib/groups/rules";

// Pure skill rules (D21-D25). No database or framework imports.

export const SKILL_NAME_MAX = 40;
export const MAX_SKILLS_PER_MEMBER = 30;

// D23: level 1-5 with a label.
export const SKILL_LEVELS = [
  { level: 1, label: "Beginner" },
  { level: 2, label: "Basic" },
  { level: 3, label: "Comfortable" },
  { level: 4, label: "Advanced" },
  { level: 5, label: "Expert" },
] as const;

export function levelLabel(level: number): string {
  return SKILL_LEVELS.find((l) => l.level === level)?.label ?? String(level);
}

/**
 * D22 (revised): a member's skills can be edited by the member themself and
 * by the group's owners. Admins can see them but not edit them.
 */
export function canEditSkills(actor: { userId: string; role: GroupRole }, targetUserId: string): boolean {
  return actor.userId === targetUserId || actor.role === "OWNER";
}

/** "  react   native " -> "react native". Case is kept; matching ignores it. */
export function normalizeSkillName(name: string): string {
  return name.normalize("NFC").trim().replace(/\s+/g, " ");
}
