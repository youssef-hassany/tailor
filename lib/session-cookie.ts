// Shared by lib/session.ts and proxy.ts. Kept dependency-free so the proxy
// does not pull in the database client.
export const SESSION_COOKIE = "session";
