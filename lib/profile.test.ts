import { describe, expect, it } from "vitest";
import {
  displayName,
  initials,
  profileFromProvider,
  profileSchema,
} from "@/lib/profile";

describe("profileSchema", () => {
  it("trims values and turns blanks into null", () => {
    expect(
      profileSchema.parse({ nickname: "  Sam  ", profileImage: "  " }),
    ).toEqual({ nickname: "Sam", profileImage: null });
  });

  it("accepts an https image URL", () => {
    const r = profileSchema.parse({
      nickname: "",
      profileImage: "https://example.com/me.png",
    });
    expect(r.profileImage).toBe("https://example.com/me.png");
  });

  it.each(["http://example.com/me.png", "javascript:alert(1)", "data:image/png;base64,AAAA", "not a url"])(
    "rejects the image URL %s",
    (profileImage) => {
      expect(profileSchema.safeParse({ nickname: "", profileImage }).success).toBe(false);
    },
  );

  it("rejects a nickname over 50 characters", () => {
    const r = profileSchema.safeParse({ nickname: "x".repeat(51), profileImage: "" });
    expect(r.success).toBe(false);
  });
});

describe("profileFromProvider", () => {
  it("keeps valid provider data", () => {
    expect(
      profileFromProvider({ name: "Sara M.", imageUrl: "https://avatars.example.com/1" }),
    ).toEqual({ nickname: "Sara M.", profileImage: "https://avatars.example.com/1" });
  });

  it("drops invalid fields instead of failing", () => {
    expect(profileFromProvider({ name: null, imageUrl: "http://insecure/x.png" })).toEqual({
      nickname: null,
      profileImage: null,
    });
  });

  it("truncates long names to the nickname limit", () => {
    expect(profileFromProvider({ name: "y".repeat(80) }).nickname).toHaveLength(50);
  });
});

describe("displayName", () => {
  it("prefers the nickname", () => {
    expect(displayName({ username: "sara-1a2b3c", nickname: "Sara" })).toBe("Sara");
  });

  it("falls back to the username when the nickname is missing or blank", () => {
    expect(displayName({ username: "sara-1a2b3c", nickname: null })).toBe("sara-1a2b3c");
    expect(displayName({ username: "sara-1a2b3c", nickname: "  " })).toBe("sara-1a2b3c");
  });
});

describe("initials", () => {
  it("takes up to two initials", () => {
    expect(initials("Sara Mohamed")).toBe("SM");
    expect(initials("omar")).toBe("O");
    expect(initials("lena_paul-k")).toBe("LP");
  });

  it("falls back to ? for an empty name", () => {
    expect(initials("   ")).toBe("?");
  });
});
