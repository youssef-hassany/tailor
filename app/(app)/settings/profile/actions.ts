"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { users } from "@/db/schema";
import { requireUser } from "@/lib/authz";
import {
  AvatarError,
  avatarKey,
  isOwnAvatarKey,
  processAvatar,
} from "@/lib/avatar";
import { db } from "@/lib/db";
import { profileSchema } from "@/lib/profile";
import {
  deleteObject,
  keyFromPublicUrl,
  publicUrl,
  putObject,
} from "@/lib/storage";

export type ProfileFormState =
  | {
      saved?: boolean;
      error?: string;
      fieldErrors?: { nickname?: string[]; avatar?: string[] };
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
  });
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const file = formData.get("avatar");
  const upload = file instanceof File && file.size > 0 ? file : null;
  const remove = formData.get("removeAvatar") === "1";

  // 1. Process and store a new picture first, so a failure changes nothing.
  let newKey: string | null = null;
  if (upload) {
    let image: Buffer;
    try {
      image = await processAvatar(new Uint8Array(await upload.arrayBuffer()));
    } catch (e) {
      if (e instanceof AvatarError) return { fieldErrors: { avatar: [e.message] } };
      throw e;
    }
    newKey = avatarKey(user.id);
    try {
      await putObject(newKey, image, "image/webp");
    } catch (e) {
      console.error("Avatar upload to R2 failed", e);
      return { error: "Couldn't upload the picture. Please try again." };
    }
  }

  const profileImage = newKey
    ? publicUrl(newKey)
    : remove
      ? null
      : user.profileImage;

  // 2. Save. If that fails, don't leave the new object behind.
  try {
    await db
      .update(users)
      .set({ nickname: parsed.data.nickname, profileImage })
      .where(eq(users.id, user.id));
  } catch (e) {
    if (newKey) await deleteObject(newKey).catch(() => {});
    throw e;
  }

  // 3. Delete the previous upload if it was replaced or removed. Provider
  //    pictures (Google/GitHub URLs) are not ours and are left alone.
  const oldKey = user.profileImage ? keyFromPublicUrl(user.profileImage) : null;
  if (oldKey && user.profileImage !== profileImage && isOwnAvatarKey(oldKey, user.id)) {
    await deleteObject(oldKey).catch((e) =>
      console.error("Couldn't delete old avatar", oldKey, e),
    );
  }

  refresh(); // re-render the page and header with the new name and picture
  return { saved: true };
}
