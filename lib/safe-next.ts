// Where to send someone after they sign in. `next` comes from the URL, so it
// must never send them to another site (an "open redirect"): only paths on
// this site are allowed, and anything else falls back to the dashboard.

export const DEFAULT_AFTER_LOGIN = "/dashboard";

export function safeNext(value: unknown): string {
  if (typeof value !== "string" || value === "") return DEFAULT_AFTER_LOGIN;
  // Must be a path: "/x", not "//evil.com" or "/\evil.com" (browsers read
  // both as another host), and no control characters (header splitting).
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return DEFAULT_AFTER_LOGIN;
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) return DEFAULT_AFTER_LOGIN;

  const base = "http://tailor.invalid";
  let url: URL;
  try {
    url = new URL(value, base);
  } catch {
    return DEFAULT_AFTER_LOGIN;
  }
  if (url.origin !== base) return DEFAULT_AFTER_LOGIN;
  // Don't send people back to the sign-in pages themselves.
  if (url.pathname === "/login" || url.pathname === "/signup") return DEFAULT_AFTER_LOGIN;
  return url.pathname + url.search;
}

/** "/login" or "/login?next=..." (the default destination isn't repeated). */
export function withNext(path: string, next: string | null | undefined): string {
  const safe = safeNext(next);
  return safe === DEFAULT_AFTER_LOGIN ? path : `${path}?next=${encodeURIComponent(safe)}`;
}
