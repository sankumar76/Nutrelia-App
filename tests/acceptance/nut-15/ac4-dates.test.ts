import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { formatDiaryDate, isValidDateParam, todayInZone } from "@/lib/dates";
import { getInitials } from "@/lib/text/initials";

// NUT-15 AC-4, AC-5 and AC-1 (initials), QA's own oracle: days-in-month and the proleptic Gregorian
// leap rule are retyped here, not imported from the code under test.

const IST = "Asia/Kolkata";

describe("AC4-01 todayInZone at the IST day boundary", () => {
  const table: readonly (readonly [string, string])[] = [
    ["2026-11-17T18:29:59.999Z", "2026-11-17"],
    ["2026-11-17T18:30:00.000Z", "2026-11-18"],
    ["2026-12-31T18:30:00Z", "2027-01-01"],
    ["2028-02-28T18:30:00Z", "2028-02-29"],
    ["2028-02-29T18:30:00Z", "2028-03-01"],
    ["2027-02-28T18:30:00Z", "2027-03-01"],
    ["2026-11-18T18:29:00Z", "2026-11-18"],
    ["2026-11-18T18:31:00Z", "2026-11-19"],
  ];
  it.each(table)("%s is %s in IST", (instant, expected) => {
    expect(todayInZone(IST, new Date(instant))).toBe(expected);
  });
});

describe("AC4-02 other zones: not hard-wired to +5:30", () => {
  const table: readonly (readonly [string, string, string])[] = [
    ["Pacific/Kiritimati", "2026-11-17T10:00:00Z", "2026-11-18"],
    ["Pacific/Kiritimati", "2026-11-17T09:59:59Z", "2026-11-17"],
    ["Pacific/Pago_Pago", "2026-11-18T10:59:59Z", "2026-11-17"],
    ["Pacific/Pago_Pago", "2026-11-18T11:00:00Z", "2026-11-18"],
    ["Asia/Kathmandu", "2026-11-17T18:14:59Z", "2026-11-17"],
    ["Asia/Kathmandu", "2026-11-17T18:15:00Z", "2026-11-18"],
    ["America/St_Johns", "2026-11-18T03:29:59Z", "2026-11-17"],
    ["America/St_Johns", "2026-11-18T03:30:00Z", "2026-11-18"],
    // DST: New York leaves DST on 2026-11-01 (06:00Z) and enters on 2026-03-08 (07:00Z).
    ["America/New_York", "2026-11-01T04:59:59Z", "2026-11-01"],
    ["America/New_York", "2026-11-02T04:59:59Z", "2026-11-01"],
    ["America/New_York", "2026-11-02T05:00:00Z", "2026-11-02"],
    ["America/New_York", "2026-03-08T04:59:59Z", "2026-03-07"],
    ["America/New_York", "2026-03-09T03:59:59Z", "2026-03-08"],
    ["America/New_York", "2026-03-09T04:00:00Z", "2026-03-09"],
    ["UTC", "2026-11-17T23:59:59Z", "2026-11-17"],
  ];
  it.each(table)("%s at %s is %s", (zone, instant, expected) => {
    expect(todayInZone(zone, new Date(instant))).toBe(expected);
  });
});

describe("AC4-03 output shape and failures", () => {
  it("is always zero-padded YYYY-MM-DD", () => {
    expect(todayInZone("UTC", new Date("2026-01-05T12:00:00Z"))).toBe("2026-01-05");
    expect(todayInZone("UTC", new Date("2026-01-05T12:00:00Z"))).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it("throws on an invalid zone name and never falls back silently", () => {
    for (const bad of ["Not/AZone", "", "Asia/Kolkatta", "UTC+5", "India"]) {
      expect(() => todayInZone(bad, new Date("2026-11-18T00:00:00Z"))).toThrow();
    }
  });
  it("throws on an invalid Date and never returns NaN text", () => {
    expect(() => todayInZone(IST, new Date(Number.NaN))).toThrow();
  });
});

describe("AC4-04 independent of the process time zone", () => {
  it("returns the same string under three TZ values", () => {
    const script =
      "import('./src/lib/dates.ts').then(m=>console.log(m.todayInZone('Asia/Kolkata',new Date('2026-11-17T18:30:00Z'))))";
    const results = ["UTC", "Pacific/Kiritimati", "America/Los_Angeles"].map((tz) =>
      execFileSync(process.execPath, ["--no-warnings", "-e", script], {
        env: { ...process.env, TZ: tz },
        encoding: "utf8",
      }).trim(),
    );
    expect(results).toEqual(["2026-11-18", "2026-11-18", "2026-11-18"]);
  });
});

/** QA's oracle, independent of the code under test. */
function oracleDaysInMonth(year: number, month: number): number {
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0;
}
const pad = (value: number, width: number): string => String(value).padStart(width, "0");

describe("AC4-05 isValidDateParam table", () => {
  const valid = [
    "2026-11-18",
    "2026-01-01",
    "2026-12-31",
    "2028-02-29",
    "2024-02-29",
    "2000-02-29",
    "0001-01-01",
    "0004-02-29",
    "0400-02-29",
    "9999-12-31",
    "2026-04-30",
    "2026-07-31",
  ];
  const invalid = [
    "2026-02-29",
    "0000-01-01",
    "0000-12-31",
    "10000-01-01",
    "0001-02-29",
    "0100-02-29",
    "0300-02-29",
    "2100-02-29",
    "1900-02-29",
    "2026-13-45",
    "2026-00-10",
    "2026-04-31",
    "2026-11-00",
    "2026-11-32",
    "2026-1-5",
    "26-11-18",
    "2026/11/18",
    "20261118",
    "2026-11-18T00:00",
    " 2026-11-18",
    "2026-11-18 ",
    "2026-11-18\n",
    "+2026-11-18",
    "-2026-11-18",
    "",
    "not-a-date",
    "NaN-NaN-NaN",
    "２０２６-１１-１８",
    "٢٠٢٦-١١-١٨",
    "2026-11-18%00",
  ];
  it.each(valid)("accepts %s", (value) => {
    expect(isValidDateParam(value)).toBe(true);
  });
  it.each(invalid)("rejects %j", (value) => {
    expect(isValidDateParam(value)).toBe(false);
  });
  it("rejects non-string input", () => {
    for (const value of [undefined, null, ["2026-11-18"], 20261118, {}, new Date()]) {
      expect(isValidDateParam(value)).toBe(false);
    }
  });
});

describe("AC4-06 exhaustive property (years 1900 to 2100, 0001 to 0200, 9800 to 9999)", () => {
  it("accepts exactly the days that exist, and never maps a year below 100 to 19xx", () => {
    const years = [
      ...Array.from({ length: 200 }, (_, index) => index + 1),
      ...Array.from({ length: 201 }, (_, index) => 1900 + index),
      ...Array.from({ length: 200 }, (_, index) => 9800 + index),
    ];
    let mismatches = 0;
    for (const year of years) {
      for (let month = 1; month <= 12; month++) {
        // One day past the end of the month and one past the day 31 limit are the edges.
        for (let day = 0; day <= 32; day++) {
          const text = `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
          const expected = day >= 1 && day <= oracleDaysInMonth(year, month);
          if (isValidDateParam(text) !== expected) mismatches++;
        }
      }
    }
    expect(mismatches).toBe(0);
    expect(isValidDateParam("0004-02-29")).toBe(true);
    expect(isValidDateParam("0099-12-31")).toBe(true);
    expect(isValidDateParam("0001-01-01")).toBe(true);
    expect(isValidDateParam("0000-06-15")).toBe(false);
    expect(isValidDateParam("10000-06-15")).toBe(false);
  });
  it("covers every year with its month edges", () => {
    for (let year = 1; year <= 9999; year++) {
      const feb = oracleDaysInMonth(year, 2);
      expect(isValidDateParam(`${pad(year, 4)}-02-${pad(feb, 2)}`)).toBe(true);
      expect(isValidDateParam(`${pad(year, 4)}-02-${pad(feb + 1, 2)}`)).toBe(false);
    }
  });
});

describe("AC4-07 cost of the check", () => {
  it("rejects very long input quickly", () => {
    for (const length of [10_000, 1_000_000]) {
      const started = performance.now();
      expect(isValidDateParam("1".repeat(length))).toBe(false);
      expect(performance.now() - started).toBeLessThan(50);
    }
  });
});

describe("AC4-14 formatDiaryDate", () => {
  const table: readonly (readonly [string, string])[] = [
    ["2026-01-01", "1 Jan 2026"],
    ["2027-02-28", "28 Feb 2027"],
    ["2028-02-29", "29 Feb 2028"],
    ["2026-03-31", "31 Mar 2026"],
    ["2026-04-30", "30 Apr 2026"],
    ["2026-05-31", "31 May 2026"],
    ["2026-06-30", "30 Jun 2026"],
    ["2026-07-31", "31 Jul 2026"],
    ["2026-08-31", "31 Aug 2026"],
    ["2026-09-05", "5 Sep 2026"],
    ["2026-10-31", "31 Oct 2026"],
    ["2026-11-30", "30 Nov 2026"],
    ["2026-12-31", "31 Dec 2026"],
    ["2026-11-18", "18 Nov 2026"],
  ];
  it.each(table)("%s is written %s", (input, expected) => {
    expect(formatDiaryDate(input)).toBe(expected);
  });
  it("does not crash at the year edges and refuses a bad date", () => {
    expect(formatDiaryDate("0001-01-01")).toMatch(/^1 Jan (0001|1)$/);
    expect(formatDiaryDate("9999-12-31")).toBe("31 Dec 9999");
    expect(() => formatDiaryDate("2026-02-29")).toThrow();
  });
});

describe("AC1-09 initials rule", () => {
  const table: readonly (readonly [string, string])[] = [
    ["priya_s", "PS"],
    ["Priya S.", "PS"],
    ["ab-cd", "AC"],
    ["priya", "P"],
    ["a b c", "AB"],
    ["a__b", "AB"],
    ["  spaced  ", "S"],
    ["a", "A"],
    ["12345", "1"],
    ["élan vital", "ÉV"],
    ["_.-", "?"],
    ["", "?"],
    ["istanbul", "I"],
  ];
  it.each(table)("%j gives %s", (name, expected) => {
    expect(getInitials(name)).toBe(expected);
  });
  it("never cuts a character in half or returns an empty avatar", () => {
    const emoji = getInitials("🥗 apple");
    expect(emoji.length).toBeGreaterThan(0);
    // No lone surrogate: re-encoding is lossless.
    expect(new TextDecoder().decode(new TextEncoder().encode(emoji))).toBe(emoji);
    expect(getInitials("e\u0301cole").normalize("NFC")).toBe("É");
    expect(getInitials("x".repeat(80))).toBe("X");
  });
});
