import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { MAX_UPLOAD_BYTES } from "@/lib/upload-limits";

// Server-side avatar processing. The browser already shrinks images before
// upload (lib/image-client.ts), but that is only an optimization: this is the
// trust boundary, so every upload is decoded, checked and re-encoded here.

export const AVATAR_SIZE = 512;
const MAX_INPUT_PIXELS = 40_000_000; // ~40 MP: rejects decompression bombs

// Raster formats only. SVG (which sharp can also read) is excluded on purpose.
const ACCEPTED_FORMATS = new Set(["jpeg", "png", "webp", "gif", "avif", "heif"]);

export class AvatarError extends Error {}

/**
 * Validate an uploaded image and turn it into a square 512×512 WebP.
 * Re-encoding drops all metadata (EXIF, GPS location, camera details).
 */
export async function processAvatar(input: Uint8Array): Promise<Buffer> {
  if (input.byteLength === 0) throw new AvatarError("The file is empty.");
  if (input.byteLength > MAX_UPLOAD_BYTES) {
    throw new AvatarError("Images must be 4 MB or smaller.");
  }

  const options = { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" } as const;

  let format: string | undefined;
  try {
    ({ format } = await sharp(input, options).metadata());
  } catch {
    throw new AvatarError("That file isn't an image we can read.");
  }
  if (!format || !ACCEPTED_FORMATS.has(format)) {
    throw new AvatarError("Use a JPEG, PNG, WebP, GIF or AVIF image.");
  }

  try {
    return await sharp(input, options)
      .rotate() // apply the EXIF orientation before metadata is dropped
      .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: "cover", position: "centre" })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    throw new AvatarError("That image couldn't be processed.");
  }
}

/** A new, unguessable object key for a user's avatar. */
export function avatarKey(userId: string): string {
  return `avatars/${userId}/${randomUUID()}.webp`;
}

/** Whether an object key is one of this user's avatars. */
export function isOwnAvatarKey(key: string, userId: string): boolean {
  return key.startsWith(`avatars/${userId}/`) && !key.includes("..");
}
