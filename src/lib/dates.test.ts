import { describe, expect, it } from "vitest";
import {
  DIARY_ROOT,
  diaryDayPath,
  formatDiaryDate,
  hasMalformedDiaryDate,
  isValidDateParam,
  todayDiaryPath,
  todayInZone,
} from "./dates";

describe("todayInZone (NUT-15 AC-4)", () => {
  it("reads the day in Asia/Kolkata around the UTC 18:30 boundary", () => {
    expect(todayInZone("Asia/Kolkata", new Date("2026-11-17T18:29:59.999Z"))).toBe("2026-11-17");
    expect(todayInZone("Asia/Kolkata", new Date("2026-11-17T18:30:00.000Z"))).toBe("2026-11-18");
  });

  it("matches the story's 18:29 and 18:31 UTC pair", () => {
    expect(todayInZone("Asia/Kolkata", new Date("2026-11-17T18:29:00Z"))).toBe("2026-11-17");
    expect(todayInZone("Asia/Kolkata", new Date("2026-11-17T18:31:00Z"))).toBe("2026-11-18");
  });

  it("rolls over month, year and leap days", () => {
    expect(todayInZone("Asia/Kolkata", new Date("2026-12-31T18:30:00Z"))).toBe("2027-01-01");
    expect(todayInZone("Asia/Kolkata", new Date("2028-02-28T18:30:00Z"))).toBe("2028-02-29");
    expect(todayInZone("Asia/Kolkata", new Date("2028-02-29T18:30:00Z"))).toBe("2028-03-01");
    expect(todayInZone("Asia/Kolkata", new Date("2027-02-28T18:30:00Z"))).toBe("2027-03-01");
  });

  it("works for other zones, including half-hour offsets and daylight saving", () => {
    const instant = new Date("2026-06-15T12:00:00Z");
    expect(todayInZone("UTC", instant)).toBe("2026-06-15");
    expect(todayInZone("Pacific/Kiritimati", new Date("2026-06-15T10:00:00Z"))).toBe("2026-06-16");
    expect(todayInZone("Pacific/Pago_Pago", new Date("2026-06-15T10:00:00Z"))).toBe("2026-06-14");
    expect(todayInZone("Asia/Kathmandu", new Date("2026-06-15T18:14:00Z"))).toBe("2026-06-15");
    expect(todayInZone("Asia/Kathmandu", new Date("2026-06-15T18:15:00Z"))).toBe("2026-06-16");
    expect(todayInZone("America/St_Johns", new Date("2026-01-15T03:29:00Z"))).toBe("2026-01-14");
    expect(todayInZone("America/St_Johns", new Date("2026-01-15T03:30:00Z"))).toBe("2026-01-15");
    // New York switches to summer time on 2026-03-08 at 07:00 UTC.
    expect(todayInZone("America/New_York", new Date("2026-03-08T04:59:00Z"))).toBe("2026-03-07");
    expect(todayInZone("America/New_York", new Date("2026-03-08T05:00:00Z"))).toBe("2026-03-08");
    expect(todayInZone("America/New_York", new Date("2026-11-01T03:59:00Z"))).toBe("2026-10-31");
    expect(todayInZone("America/New_York", new Date("2026-11-01T04:00:00Z"))).toBe("2026-11-01");
  });

  it("always returns a zero-padded YYYY-MM-DD string", () => {
    expect(todayInZone("UTC", new Date("2026-01-05T00:00:00Z"))).toBe("2026-01-05");
  });

  it("throws on an unknown zone name instead of falling back (no silent default)", () => {
    expect(() => todayInZone("Mars/Olympus", new Date("2026-01-05T00:00:00Z"))).toThrow(/Mars/);
  });

  it("throws on an invalid Date", () => {
    expect(() => todayInZone("UTC", new Date(Number.NaN))).toThrow(/invalid/i);
  });

  it("uses the current time when no instant is given", () => {
    expect(todayInZone("UTC")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("isValidDateParam (NUT-15 AC-5)", () => {
  it.each([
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
  ])("accepts the real calendar date %s", (value) => {
    expect(isValidDateParam(value)).toBe(true);
  });

  it.each([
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
    "\uFF12\uFF10\uFF12\uFF16-\uFF11\uFF11-\uFF11\uFF18",
    "\u0662\u0660\u0662\u0666-\u0661\u0661-\u0661\u0668",
    "2026-11-18%00",
  ])("rejects %j", (value) => {
    expect(isValidDateParam(value)).toBe(false);
  });

  it("rejects values that are not strings", () => {
    expect(isValidDateParam(undefined)).toBe(false);
    expect(isValidDateParam(null)).toBe(false);
    expect(isValidDateParam(["2026-11-18"])).toBe(false);
    expect(isValidDateParam(20261118)).toBe(false);
  });

  it("answers quickly for very long input", () => {
    const started = performance.now();
    expect(isValidDateParam("9".repeat(1_000_000))).toBe(false);
    expect(performance.now() - started).toBeLessThan(50);
  });

  it("agrees with an independent calendar for every day of years 1 to 9999 sampled by month edges", () => {
    const leap = (year: number): boolean =>
      (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    const days = (year: number, month: number): number =>
      month === 2 ? (leap(year) ? 29 : 28) : [4, 6, 9, 11].includes(month) ? 30 : 31;
    for (let year = 1; year <= 9999; year += 1) {
      for (let month = 1; month <= 12; month += 1) {
        const last = days(year, month);
        const prefix = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
        expect(isValidDateParam(`${prefix}-${String(last).padStart(2, "0")}`)).toBe(true);
        expect(isValidDateParam(`${prefix}-${String(last + 1).padStart(2, "0")}`)).toBe(false);
        expect(isValidDateParam(`${prefix}-01`)).toBe(true);
        expect(isValidDateParam(`${prefix}-00`)).toBe(false);
      }
    }
  });
});

describe("formatDiaryDate (NUT-15 AC-4)", () => {
  it.each([
    ["2026-11-18", "18 Nov 2026"],
    ["2026-01-01", "1 Jan 2026"],
    ["2027-02-28", "28 Feb 2027"],
    ["2028-02-29", "29 Feb 2028"],
    ["2026-09-05", "5 Sep 2026"],
    ["2026-12-31", "31 Dec 2026"],
    ["0001-01-01", "1 Jan 0001"],
    ["9999-12-31", "31 Dec 9999"],
  ])("writes %s as %s", (value, expected) => {
    expect(formatDiaryDate(value)).toBe(expected);
  });

  it("covers every month name", () => {
    const names = Array.from(
      { length: 12 },
      (_, index) => formatDiaryDate(`2026-${String(index + 1).padStart(2, "0")}-10`).split(" ")[1],
    );
    expect(names).toEqual([
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ]);
  });

  it("refuses a value that is not a real date", () => {
    expect(() => formatDiaryDate("2026-02-30")).toThrow(/date/i);
  });
});

describe("Diary paths (NUT-15 PRF-04, QLT-07)", () => {
  it("writes a day below the Diary root", () => {
    expect(DIARY_ROOT).toBe("/diary");
    expect(diaryDayPath("2026-11-18")).toBe("/diary/2026-11-18");
  });

  it("names today's Diary in the given zone, on both sides of the UTC 18:30 boundary in Kolkata", () => {
    expect(todayDiaryPath("Asia/Kolkata", new Date("2026-11-17T18:29:00Z"))).toBe(
      "/diary/2026-11-17",
    );
    expect(todayDiaryPath("Asia/Kolkata", new Date("2026-11-17T18:31:00Z"))).toBe(
      "/diary/2026-11-18",
    );
  });
});

describe("hasMalformedDiaryDate (NUT-15 DEF-009, AC5-06, SEC-05)", () => {
  it.each([
    "/diary/%",
    "/diary/%zz",
    "/diary/%E0%A4%A",
    "/diary/%41%",
    "/diary/2026-11-18%",
    "/diary/%c0%af%",
    "/diary/%25%",
  ])("flags the undecodable date segment in %s", (pathname) => {
    expect(hasMalformedDiaryDate(pathname)).toBe(true);
  });

  it.each([
    "/diary/2026-11-18",
    "/diary/%32026-11-18",
    "/diary/not-a-date",
    "/diary/%25",
    "/diary/%E0%A4%A4",
    "/diary/",
    "/diary",
    "/diary/2026-11-18/extra",
    "/diary/2026-11-18/%",
    "/",
    "/%",
    "/api/health%",
    "/diaryx/%",
  ])("leaves %s to the router", (pathname) => {
    expect(hasMalformedDiaryDate(pathname)).toBe(false);
  });
});
