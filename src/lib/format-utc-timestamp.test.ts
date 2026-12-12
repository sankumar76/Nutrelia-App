import { describe, expect, it, vi } from "vitest";
import { formatUtcTimestamp } from "./format-utc-timestamp";

describe("formatUtcTimestamp", () => {
  it("AC-4 shows the date, the 24-hour time and the zone", () => {
    expect(formatUtcTimestamp(new Date("2026-11-18T14:05:09.999Z"))).toBe("18 Nov 2026, 14:05 UTC");
  });

  it("AC-4 pads the hour and minute and uses 00 at midnight", () => {
    expect(formatUtcTimestamp(new Date("2026-01-02T00:03:00Z"))).toBe("2 Jan 2026, 00:03 UTC");
  });

  it("AC-4 does not depend on the server time zone", () => {
    vi.stubEnv("TZ", "Asia/Kolkata");
    try {
      expect(formatUtcTimestamp(new Date("2026-11-18T23:30:00Z"))).toBe("18 Nov 2026, 23:30 UTC");
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
