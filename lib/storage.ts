import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

// Cloudflare R2 through its S3-compatible API. Server-only: credentials come
// from R2_* environment variables and must never reach the browser.

let client: S3Client | undefined;

function r2(): S3Client {
  client ??= new S3Client({
    region: "auto", // R2 ignores regions but the SDK requires one
    endpoint: requireEnv("R2_ENDPOINT"),
    credentials: {
      accessKeyId: requireEnv("R2_ACCESS_KEY_ID"),
      secretAccessKey: requireEnv("R2_SECRET_ACCESS_KEY"),
    },
  });
  return client;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

const publicBase = () => requireEnv("R2_PUBLIC_URL").replace(/\/+$/, "");

/** Public URL of an object, served by the bucket's public domain. */
export function publicUrl(key: string): string {
  return `${publicBase()}/${key}`;
}

/** The object key behind one of our public URLs, or null for any other URL. */
export function keyFromPublicUrl(url: string): string | null {
  const prefix = `${publicBase()}/`;
  return url.startsWith(prefix) ? url.slice(prefix.length) : null;
}

export async function putObject(
  key: string,
  body: Uint8Array,
  contentType: string,
): Promise<void> {
  await r2().send(
    new PutObjectCommand({
      Bucket: requireEnv("R2_BUCKET_NAME"),
      Key: key,
      Body: body,
      ContentType: contentType,
      // Every upload gets a new key, so its content never changes.
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
}

export async function deleteObject(key: string): Promise<void> {
  await r2().send(
    new DeleteObjectCommand({ Bucket: requireEnv("R2_BUCKET_NAME"), Key: key }),
  );
}
