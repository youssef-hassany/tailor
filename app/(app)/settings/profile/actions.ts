"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { users } from "@/db/schema";
import { requireUser } from "@/lib/authz";
import { db } from "@/lib/db";
import { profileSchema } from "@/lib/profile";

export type ProfileFormState =
  | {
      saved?: boolean;
      fieldErrors?: { nickname?: string[]; profileImage?: string[] };
    }
  | undefined;

export async function updateProfile(
  _: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  // Always re-check the session: server actions are public endpoints.
  const user = await requireUser();

  const parsed = profileSchema.safeParse({
    nickname: String(formData.get("nickname") ?? ""),
    profileImage: String(formData.get("profileImage") ?? ""),
  });
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  await db
    .update(users)
    .set({
      nickname: parsed.data.nickname,
      profileImage: parsed.data.profileImage,
    })
    .where(eq(users.id, user.id));

  refresh(); // re-render the page and header with the new name and picture
  return { saved: true };
}
