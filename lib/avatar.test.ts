import sharp, { type Sharp } from "sharp";
import { describe, expect, it } from "vitest";
import {
  AVATAR_SIZE,
  AvatarError,
  avatarKey,
  isOwnAvatarKey,
  processAvatar,
} from "@/lib/avatar";
import { MAX_UPLOAD_BYTES } from "@/lib/upload-limits";

const image = (width: number, height: number) =>
  sharp({
    create: { width, height, channels: 3, background: { r: 200, g: 80, b: 40 } },
  });

describe("processAvatar", () => {
  it.each([
    ["jpeg", (s: Sharp) => s.jpeg()],
    ["png", (s: Sharp) => s.png()],
    ["webp", (s: Sharp) => s.webp()],
    ["gif", (s: Sharp) => s.gif()],
    ["avif", (s: Sharp) => s.avif()],
  ])("turns a %s into a 512×512 WebP", async (_, encode) => {
    const input = await encode(image(1200, 800)).toBuffer();
    const out = await sharp(await processAvatar(input)).metadata();
    expect(out).toMatchObject({ format: "webp", width: AVATAR_SIZE, height: AVATAR_SIZE });
  });

  it("removes metadata such as EXIF and GPS data", async () => {
    const input = await image(600, 600)
      .jpeg()
      .withExif({ IFD0: { Make: "PhoneMaker", Model: "Secret Phone" } })
      .toBuffer();
    expect((await sharp(input).metadata()).exif).toBeDefined();

    const out = await sharp(await processAvatar(input)).metadata();
    expect(out.exif).toBeUndefined();
  });

  it("applies the EXIF orientation", async () => {
    // A 400×200 image tagged "rotate 90°" is really 200×400. After the centre
    // crop to a square the result is the same size, so check the crop came
    // from the rotated image: its colours differ top vs. bottom.
    const half = (color: { r: number; g: number; b: number }) =>
      sharp({ create: { width: 200, height: 200, channels: 3, background: color } })
        .png()
        .toBuffer();
    const input = await sharp({
      create: { width: 400, height: 200, channels: 3, background: { r: 0, g: 0, b: 0 } },
    })
      .composite([
        { input: await half({ r: 255, g: 0, b: 0 }), left: 0, top: 0 },
        { input: await half({ r: 0, g: 0, b: 255 }), left: 200, top: 0 },
      ])
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();

    const { data, info } = await sharp(await processAvatar(input))
      .raw()
      .toBuffer({ resolveWithObject: true });
    const pixel = (x: number, y: number) => {
      const i = (y * info.width + x) * info.channels;
      return [data[i], data[i + 1], data[i + 2]];
    };
    // Rotated 90° clockwise: red ends up on top, blue at the bottom.
    expect(pixel(256, 10)[0]).toBeGreaterThan(200);
    expect(pixel(256, 500)[2]).toBeGreaterThan(200);
  });

  it("rejects SVG", async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>',
    );
    await expect(processAvatar(svg)).rejects.toThrow("Use a JPEG, PNG, WebP, GIF or AVIF image.");
  });

  it("rejects files that aren't images", async () => {
    await expect(processAvatar(Buffer.from("definitely not an image"))).rejects.toBeInstanceOf(
      AvatarError,
    );
  });

  it("rejects empty and oversized files before decoding", async () => {
    await expect(processAvatar(new Uint8Array())).rejects.toThrow("The file is empty.");
    await expect(processAvatar(new Uint8Array(MAX_UPLOAD_BYTES + 1))).rejects.toThrow(
      "4 MB or smaller",
    );
  });

  it("rejects images with too many pixels", async () => {
    const huge = await image(8000, 6000).png({ compressionLevel: 9 }).toBuffer(); // 48 MP
    expect(huge.byteLength).toBeLessThan(MAX_UPLOAD_BYTES);
    await expect(processAvatar(huge)).rejects.toBeInstanceOf(AvatarError);
  });
});

describe("avatar keys", () => {
  it("are unique and scoped to the user", () => {
    const a = avatarKey("user-1");
    expect(a).toMatch(/^avatars\/user-1\/[0-9a-f-]{36}\.webp$/);
    expect(avatarKey("user-1")).not.toBe(a);
  });

  it("recognises only the user's own avatar keys", () => {
    expect(isOwnAvatarKey("avatars/user-1/x.webp", "user-1")).toBe(true);
    expect(isOwnAvatarKey("avatars/user-2/x.webp", "user-1")).toBe(false);
    expect(isOwnAvatarKey("avatars/user-1/../user-2/x.webp", "user-1")).toBe(false);
    expect(isOwnAvatarKey("other/user-1/x.webp", "user-1")).toBe(false);
  });
});
