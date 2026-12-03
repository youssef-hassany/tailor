"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/authz";
import { inviteUrl } from "@/lib/groups/invites";
import {
  createGroupSchema,
  inviteTokenSchema,
  updateGroupSchema,
  qualificationScoreSchema,
  roleSchema,
  uuidSchema,
} from "@/lib/groups/schemas";
import {
  acceptInvite,
  changeRole,
  createGroup,
  createInvite,
  deleteGroup,
  GroupError,
  joinPublicGroup,
  leaveGroup,
  removeMember,
  revokeInvite,
  setQualificationScore,
  updateGroup,
} from "@/lib/groups/service";

// Server actions for groups: thin wrappers that check the session, parse the
// form with Zod, and call lib/groups/service.ts, which enforces permissions.

const str = (fd: FormData, name: string) => String(fd.get(name) ?? "");

/** Turn expected service errors into form state; let anything else throw. */
function failed(e: unknown): ActionState {
  if (e instanceof GroupError) return { error: e.message };
  throw e;
}

/** A uuid field, e.g. groupId or userId; a bad value is treated as "not found". */
function idFrom(fd: FormData, name = "groupId"): string {
  const parsed = uuidSchema.safeParse(str(fd, name));
  if (!parsed.success) throw new GroupError("Not found.", "NOT_FOUND");
  return parsed.data;
}

/** The fields of components/groups/group-form.tsx. */
function groupFields(fd: FormData) {
  return {
    name: str(fd, "name"),
    description: str(fd, "description"),
    isPrivate: str(fd, "visibility") === "public" ? null : "on",
  };
}

export async function createGroupAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = createGroupSchema.safeParse(groupFields(fd));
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
    await leaveGroup(user.id, idFrom(fd));
  } catch (e) {
    return failed(e);
  }
  redirect("/dashboard");
}

export async function updateGroupAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = updateGroupSchema.safeParse({
    ...groupFields(fd),
    membersCanCreateTasks: fd.get("membersCanCreateTasks"),
  });
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  try {
    await updateGroup(user.id, idFrom(fd), parsed.data);
  } catch (e) {
    return failed(e);
  }
  refresh();
  return { ok: true };
}

/** D17: owners only, after typing the group's name. */
export async function deleteGroupAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  try {
    await deleteGroup(user.id, idFrom(fd), str(fd, "confirmText"), {
      onlyIfSoleMember: str(fd, "soleMember") === "1",
    });
  } catch (e) {
    return failed(e);
  }
  redirect("/dashboard");
}

/** D7: join a public group from Browse. */
export async function joinPublicGroupAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  let groupId: string;
  try {
    groupId = idFrom(fd);
    await joinPublicGroup(user.id, groupId);
  } catch (e) {
    return failed(e);
  }
  redirect(`/groups/${groupId}`);
}

// --- Members -----------------------------------------------------------------

export async function changeRoleAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const role = roleSchema.safeParse(str(fd, "role"));
  if (!role.success) return { error: "Choose a valid role." };
  try {
    await changeRole(user.id, idFrom(fd), idFrom(fd, "userId"), role.data);
  } catch (e) {
    return failed(e);
  }
  refresh();
  return { ok: true };
}

export async function setScoreAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const score = qualificationScoreSchema.safeParse(str(fd, "score"));
  if (!score.success) return { error: score.error.issues[0]?.message };
  try {
    await setQualificationScore(user.id, idFrom(fd), idFrom(fd, "userId"), score.data);
  } catch (e) {
    return failed(e);
  }
  refresh();
  return { ok: true };
}

export async function removeMemberAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  try {
    await removeMember(user.id, idFrom(fd), idFrom(fd, "userId"));
  } catch (e) {
    return failed(e);
  }
  refresh();
  return { ok: true };
}

// --- Invites -----------------------------------------------------------------

export type CreateInviteState = (ActionState & { link?: string; expiresAt?: string }) | undefined;

/** D16: the link is returned once; only its hash is stored. */
export async function createInviteAction(
  _: CreateInviteState,
  fd: FormData,
): Promise<CreateInviteState> {
  const user = await requireUser();
  try {
    const { token, expiresAt } = await createInvite(user.id, idFrom(fd));
    refresh();
    return { ok: true, link: inviteUrl(token), expiresAt: expiresAt.toISOString() };
  } catch (e) {
    return failed(e);
  }
}

export async function revokeInviteAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  try {
    await revokeInvite(user.id, idFrom(fd), idFrom(fd, "inviteId"));
  } catch (e) {
    return failed(e);
  }
  refresh();
  return { ok: true };
}

export async function acceptInviteAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const token = inviteTokenSchema.safeParse(str(fd, "token"));
  if (!token.success) return { error: "This invite link is invalid or has expired." };
  let groupId: string;
  try {
    groupId = await acceptInvite(user.id, token.data);
  } catch (e) {
    return failed(e);
  }
  redirect(`/groups/${groupId}`);
}
