import { describe, expect, it, vi } from "vitest";

// authz.ts imports the session module, which needs Next's request APIs and a
// database. hasRole is pure, so stub those out.
vi.mock("@/lib/session", () => ({ getCurrentUser: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));

const { hasRole } = await import("@/lib/authz");

describe("hasRole", () => {
  it("lets a role satisfy itself and every lower role", () => {
    expect(hasRole("OWNER", "OWNER")).toBe(true);
    expect(hasRole("OWNER", "ADMIN")).toBe(true);
    expect(hasRole("OWNER", "USER")).toBe(true);
    expect(hasRole("ADMIN", "USER")).toBe(true);
    expect(hasRole("USER", "USER")).toBe(true);
  });

  it("rejects a lower role", () => {
    expect(hasRole("USER", "ADMIN")).toBe(false);
    expect(hasRole("ADMIN", "OWNER")).toBe(false);
  });
});
