import { describe, expect, it } from "vitest";
import { emptyDraft, todayInBangkok } from "@/lib/client/draft";

describe("default match date of an upload", () => {
  it("is today's date in Bangkok, even late at night UTC", () => {
    expect(todayInBangkok(new Date("2026-12-02T03:00:00Z"))).toBe("2026-12-02");
    // 23:30 UTC on 1 Dec is already 06:30 on 2 Dec in Bangkok.
    expect(todayInBangkok(new Date("2026-12-01T23:30:00Z"))).toBe("2026-12-02");
    // 16:59 UTC on 30 Nov is still 30 Nov in Bangkok (the last quarterly season).
    expect(todayInBangkok(new Date("2026-11-30T16:59:00Z"))).toBe("2026-11-30");
  });

  it("pre-fills a single upload but leaves batch imports of old shots empty", () => {
    expect(emptyDraft("2026-12-02").playedOn).toBe("2026-12-02");
    expect(emptyDraft().playedOn).toBeNull();
  });
});
