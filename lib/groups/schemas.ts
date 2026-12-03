import { z } from "zod";
import { GROUP_ROLES } from "@/lib/groups/rules";

export const GROUP_NAME_MAX = 100;
export const GROUP_DESCRIPTION_MAX = 1000;

const name = z
  .string()
  .trim()
  .min(1, "Give the group a name.")
  .max(GROUP_NAME_MAX, `Names can be at most ${GROUP_NAME_MAX} characters.`);

const description = z
  .string()
  .trim()
  .max(GROUP_DESCRIPTION_MAX, `Descriptions can be at most ${GROUP_DESCRIPTION_MAX} characters.`)
  .transform((v) => (v === "" ? null : v));

// Checkboxes send "on" when checked and nothing when not.
const checkbox = z
  .union([z.literal("on"), z.literal("true"), z.null(), z.undefined()])
  .transform((v) => v === "on" || v === "true");

export const createGroupSchema = z.object({
  name,
  description,
  isPrivate: checkbox,
});
export type CreateGroupInput = z.infer<typeof createGroupSchema>;

// Settings edit the same fields. D9's membersCanCreateTasks switch joins
// this when tasks exist (Phase 1 step 4).
export const updateGroupSchema = createGroupSchema;
export type UpdateGroupInput = z.infer<typeof updateGroupSchema>;

export const roleSchema = z.enum(GROUP_ROLES);

export const qualificationScoreSchema = z
  .string()
  .trim()
  .transform((v, ctx) => {
    if (v === "") return null;
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0 || n > 100) {
      ctx.addIssue({ code: "custom", message: "Use a whole number from 0 to 100." });
      return z.NEVER;
    }
    return n;
  });

export const uuidSchema = z.uuid();

/** Invite tokens are 32 random bytes in base64url (43 characters). */
export const inviteTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
