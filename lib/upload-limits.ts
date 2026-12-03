// Shared by the browser (lib/image-client.ts) and the server (lib/avatar.ts).
// Must stay below experimental.serverActions.bodySizeLimit in next.config.ts.
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB
