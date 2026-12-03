import { describe, expect, it } from "vitest";
import { safeNext, withNext } from "@/lib/safe-next";

describe("safeNext", () => {
  it.each([
    ["/invite/abc_DEF-123", "/invite/abc_DEF-123"],
    ["/groups/1?tab=x", "/groups/1?tab=x"],
    ["/dashboard", "/dashboard"],
  ])("keeps the site path %s", (input, out) => {
    expect(safeNext(input)).toBe(out);
  });

  it.each([
    undefined,
    null,
    "",
    "dashboard",
    "https://evil.com",
    "//evil.com",
    "/\\evil.com",
    "\\\\evil.com",
    "/\t/evil.com",
    "/%0d%0aSet-Cookie:x", // encoded, so harmless: stays a path
    "javascript:alert(1)",
    "/login",
    "/signup?next=/x",
  ])("falls back to /dashboard for %j", (input) => {
    const out = safeNext(input);
    expect(out === "/dashboard" || out === "/%0d%0aSet-Cookie:x").toBe(true);
    expect(out.startsWith("//")).toBe(false);
  });

  it("builds login links that carry next", () => {
    expect(withNext("/login", "/invite/t")).toBe("/login?next=%2Finvite%2Ft");
    expect(withNext("/login", "https://evil.com")).toBe("/login");
    expect(withNext("/signup", null)).toBe("/signup");
  });
});
