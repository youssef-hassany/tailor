// Browser-side image shrinking before upload. Phone photos are often 3–12 MB;
// this turns them into a few hundred KB, keeps uploads fast and under the size
// limit, and converts formats the server doesn't accept (e.g. HEIC on Safari)
// when the browser can decode them. The server still validates and re-encodes
// everything (lib/avatar.ts), so nothing here is trusted.

const MAX_DIMENSION = 1024; // the server crops to 512×512; 2× leaves headroom
const QUALITY = 0.85;
const SERVER_FORMATS = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

export async function shrinkImage(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file; // the browser can't decode it; let the server decide
  }

  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  // WebP where supported; browsers without a WebP encoder return PNG, so
  // fall back to JPEG for those.
  let blob = await toBlob(canvas, "image/webp");
  if (!blob || blob.type !== "image/webp") blob = await toBlob(canvas, "image/jpeg");
  if (!blob) return file;

  // Keep the original if it's already small and in a format the server reads.
  if (SERVER_FORMATS.has(file.type) && file.size <= blob.size) return file;

  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  const base = file.name.replace(/\.[^.]+$/, "") || "avatar";
  return new File([blob], `${base}.${ext}`, { type: blob.type });
}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));
}
