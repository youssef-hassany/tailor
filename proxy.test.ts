import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "@/proxy";

const request = (path: string, signedIn: boolean) =>
  new NextRequest(`http://localhost:3000${path}`, {
    headers: signedIn ? { cookie: "session=abc" } : {},
  });

const redirectTarget = (res: Response | undefined) =>
  res?.headers.get("location") ?? null;

describe("proxy routing", () => {
  it("sends signed-in visitors from / to /dashboard", () => {
    expect(redirectTarget(proxy(request("/", true)))).toBe(
      "http://localhost:3000/dashboard",
    );
  });

  it("shows the landing page at / to signed-out visitors", () => {
    expect(redirectTarget(proxy(request("/", false)))).toBeNull();
  });

  it("sends signed-out visitors from /dashboard to plain /login", () => {
    expect(redirectTarget(proxy(request("/dashboard", false)))).toBe(
      "http://localhost:3000/login",
    );
  });

  it.each([
    ["/settings/profile", "%2Fsettings%2Fprofile"],
    ["/invite/abc123", "%2Finvite%2Fabc123"],
    ["/groups/g1/members?x=1", "%2Fgroups%2Fg1%2Fmembers%3Fx%3D1"],
  ])("sends signed-out visitors from %s to /login with next", (path, next) => {
    expect(redirectTarget(proxy(request(path, false)))).toBe(
      `http://localhost:3000/login?next=${next}`,
    );
  });

  it.each(["/dashboard", "/settings/profile"])(
    "lets signed-in visitors through to %s",
    (path) => {
      expect(redirectTarget(proxy(request(path, true)))).toBeNull();
    },
  );
});
