import { afterEach, describe, expect, it, vi } from "vitest";
import { keyFromPublicUrl, publicUrl } from "@/lib/storage";

describe("public URLs", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("builds and parses URLs under R2_PUBLIC_URL", () => {
    vi.stubEnv("R2_PUBLIC_URL", "https://pub-abc.r2.dev/");
    const url = publicUrl("avatars/u1/x.webp");
    expect(url).toBe("https://pub-abc.r2.dev/avatars/u1/x.webp");
    expect(keyFromPublicUrl(url)).toBe("avatars/u1/x.webp");
  });

  it("returns null for URLs that aren't ours", () => {
    vi.stubEnv("R2_PUBLIC_URL", "https://pub-abc.r2.dev");
    expect(keyFromPublicUrl("https://avatars.githubusercontent.com/u/1")).toBeNull();
    expect(keyFromPublicUrl("https://pub-abc.r2.dev.evil.com/avatars/u1/x.webp")).toBeNull();
  });
});
