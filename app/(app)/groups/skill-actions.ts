"use server";

import { refresh } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/authz";
import { uuidSchema } from "@/lib/groups/schemas";
import { GroupError } from "@/lib/groups/service";
import { skillLevelSchema, skillNameSchema } from "@/lib/skills/schemas";
import { removeMemberSkill, setMemberSkill } from "@/lib/skills/service";

// Member skills (D21-D25). Permissions are enforced in lib/skills/service.ts.

const str = (fd: FormData, name: string) => String(fd.get(name) ?? "");

function ids(fd: FormData, ...names: string[]): string[] {
  return names.map((name) => {
    const parsed = uuidSchema.safeParse(str(fd, name));
    if (!parsed.success) throw new GroupError("Not found.", "NOT_FOUND");
    return parsed.data;
  });
}

function failed(e: unknown): ActionState {
  if (e instanceof GroupError) return { error: e.message };
  throw e;
}

/** Add a skill, or change its level. */
export async function setSkillAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const name = skillNameSchema.safeParse(str(fd, "name"));
  if (!name.success) return { error: name.error.issues[0]?.message };
  const level = skillLevelSchema.safeParse(str(fd, "level"));
  if (!level.success) return { error: level.error.issues[0]?.message };
  try {
    const [groupId, userId] = ids(fd, "groupId", "userId");
    await setMemberSkill(user.id, groupId, userId, name.data, level.data);
  } catch (e) {
    return failed(e);
  }
  refresh();
  return { ok: true };
}

export async function removeSkillAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  try {
    const [groupId, userId, skillId] = ids(fd, "groupId", "userId", "skillId");
    await removeMemberSkill(user.id, groupId, userId, skillId);
  } catch (e) {
    return failed(e);
  }
  refresh();
  return { ok: true };
}
