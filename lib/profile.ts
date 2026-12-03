import { z } from "zod";

export const NICKNAME_MAX = 50;
export const PROFILE_IMAGE_MAX = 2048;

const blankToNull = (v: string) => (v === "" ? null : v);

const nickname = z
  .string()
  .trim()
  .max(NICKNAME_MAX, `Nickname must be at most ${NICKNAME_MAX} characters.`)
  .transform(blankToNull);

// https only: blocks javascript:/data: URLs and mixed content. The browser
// loads the image directly; the server never fetches it.
const profileImage = z
  .string()
  .trim()
  .max(PROFILE_IMAGE_MAX, "Image URL is too long.")
  .transform(blankToNull)
  .pipe(
    z
      .url({ protocol: /^https$/, error: "Enter a full https:// image URL." })
      .nullable(),
  );

// Profile settings form. Empty fields clear the value.
export const profileSchema = z.object({ nickname, profileImage });
export type ProfileInput = z.infer<typeof profileSchema>;

// Profile data from Google/GitHub at sign-up. Each field is checked on its
// own, and anything invalid is dropped instead of failing the sign-in.
export function profileFromProvider(raw: {
  name?: string | null;
  imageUrl?: string | null;
}): ProfileInput {
  const n = nickname.safeParse((raw.name ?? "").slice(0, NICKNAME_MAX));
  const i = profileImage.safeParse(raw.imageUrl ?? "");
  return {
    nickname: n.success ? n.data : null,
    profileImage: i.success ? i.data : null,
  };
}

// The name shown across the app: nickname if set, otherwise username.
export function displayName(user: {
  username: string;
  nickname?: string | null;
}): string {
  return user.nickname?.trim() || user.username;
}

// Up to two initials for the avatar fallback, e.g. "Sara Mohamed" -> "SM".
export function initials(name: string): string {
  const letters = name
    .trim()
    .split(/[\s_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => Array.from(word)[0]!.toUpperCase());
  return letters.join("") || "?";
}
