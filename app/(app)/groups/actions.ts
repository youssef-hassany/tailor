"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/authz";
import { createGroupSchema, uuidSchema } from "@/lib/groups/schemas";
import { createGroup, GroupError, leaveGroup } from "@/lib/groups/service";

// Server actions for groups: thin wrappers that check the session, parse the
// form with Zod, and call lib/groups/service.ts, which enforces permissions.

const str = (fd: FormData, name: string) => String(fd.get(name) ?? "");

/** Turn expected service errors into form state; let anything else throw. */
function failed(e: unknown): ActionState {
  if (e instanceof GroupError) return { error: e.message };
  throw e;
}

function groupIdFrom(fd: FormData): string {
  const parsed = uuidSchema.safeParse(str(fd, "groupId"));
  if (!parsed.success) throw new GroupError("Group not found.", "NOT_FOUND");
  return parsed.data;
}

export async function createGroupAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = createGroupSchema.safeParse({
    name: str(fd, "name"),
    description: str(fd, "description"),
    key: str(fd, "key"),
    isPrivate: str(fd, "visibility") === "public" ? null : "on",
  });
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  let groupId: string;
  try {
    groupId = await createGroup(user.id, parsed.data);
  } catch (e) {
    return failed(e);
  }
  redirect(`/groups/${groupId}`);
}

export async function leaveGroupAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  try {
    await leaveGroup(user.id, groupIdFrom(fd));
  } catch (e) {
    return failed(e);
  }
  redirect("/dashboard");
}
