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

  it.each(["/dashboard", "/settings/profile"])(
    "sends signed-out visitors from %s to /login",
    (path) => {
      expect(redirectTarget(proxy(request(path, false)))).toBe(
        "http://localhost:3000/login",
      );
    },
  );

  it.each(["/dashboard", "/settings/profile"])(
    "lets signed-in visitors through to %s",
    (path) => {
      expect(redirectTarget(proxy(request(path, true)))).toBeNull();
    },
  );
});
