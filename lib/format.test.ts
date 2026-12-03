import { describe, expect, it } from "vitest";
import { relativeTime } from "@/lib/format";

describe("relativeTime", () => {
  const now = new Date("2026-01-10T12:00:00Z");
  it.each([
    ["2026-01-17T12:00:00Z", "in 7 days"],
    ["2026-01-07T12:00:00Z", "3 days ago"],
    ["2026-01-09T12:00:00Z", "yesterday"],
    ["2026-01-10T09:00:00Z", "3 hours ago"],
    ["2026-01-10T12:05:00Z", "in 5 minutes"],
    ["2026-01-10T12:00:20Z", "just now"],
  ])("%s -> %s", (iso, label) => {
    expect(relativeTime(new Date(iso), now)).toBe(label);
  });
});
