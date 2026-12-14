import { describe, expect, it } from "vitest";
import { todayInZone } from "./dates";
import { checkDateOfBirth, isAdult, isDateOfBirthText, parseDateOfBirth } from "./age";

// Golden tests for the 18+ rule (NUT-19 AC-3, AC-4). Dates are synthetic anchors, never a real
// person's birthday. Names carry the QA design anchors (D-nn) and the AC-3 case letters.

describe("isAdult (AC-3)", () => {
  it.each([
    ["(a) D-01 18th birthday today", "2008-12-18", "2026-12-18", true],
    ["(b) D-02 one day later (17y 364d)", "2008-12-19", "2026-12-18", false],
    ["D-03 turned 18 yesterday", "2008-12-17", "2026-12-18", true],
    ["(c) D-04 29 Feb birth, 28 Feb of a non-leap year", "2008-02-29", "2026-02-28", false],
    ["(d) D-05 29 Feb birth, 1 Mar of that year", "2008-02-29", "2026-03-01", true],
    ["D-06 the day before D-04", "2008-02-29", "2026-02-27", false],
    ["D-06 the day after D-05", "2008-02-29", "2026-03-02", true],
    ["D-07 1 Mar birth, 28 Feb", "2008-03-01", "2026-02-28", false],
    ["D-07 1 Mar birth, 1 Mar", "2008-03-01", "2026-03-01", true],
    ["D-08 century leap birth, 28 Feb", "2000-02-29", "2018-02-28", false],
    ["D-08 century leap birth, 1 Mar", "2000-02-29", "2018-03-01", true],
    ["D-09 leap birth 2004", "2004-02-29", "2022-02-28", false],
    ["D-09 leap birth 2012", "2012-02-29", "2030-02-28", false],
    ["D-10 today is 29 Feb, born 29 Feb 20 years ago", "2008-02-29", "2028-02-29", true],
    ["(e) D-11 today is 29 Feb, born 28 Feb 18 years earlier", "2010-02-28", "2028-02-29", true],
    ["(e) D-11 today is 29 Feb, born 1 Mar 18 years earlier", "2010-03-01", "2028-02-29", false],
    ["D-12 28 Feb birth, day before the 18th birthday", "2010-02-28", "2028-02-27", false],
    ["D-12 28 Feb birth, on the 18th birthday", "2010-02-28", "2028-02-28", true],
    ["D-13 31 Dec birth, on the day", "2009-12-31", "2027-12-31", true],
    ["D-13 31 Dec birth, the day before", "2009-12-31", "2027-12-30", false],
    ["D-13 1 Jan birth, on the day", "2009-01-01", "2027-01-01", true],
    ["D-13 1 Jan birth, the day before", "2009-01-01", "2026-12-31", false],
    ["D-14 30 April birth, on the day", "2009-04-30", "2027-04-30", true],
    ["D-15 earliest accepted date", "1900-01-01", "2026-12-18", true],
    ["D-18 born today", "2026-12-18", "2026-12-18", false],
  ] as const)("%s", (_name, dateOfBirth, today, expected) => {
    expect(isAdult(dateOfBirth, today)).toBe(expected);
  });

  it("fails closed on anything that is not a real date", () => {
    expect(isAdult("2008-02-30", "2026-12-18")).toBe(false);
    expect(isAdult("2008-12-18", "2026-02-30")).toBe(false);
    expect(isAdult("", "2026-12-18")).toBe(false);
  });

  it("is monotonic: if a date of birth is adult, every earlier one is", () => {
    for (const today of ["2026-02-28", "2026-03-01", "2028-02-29", "2027-12-31"]) {
      let seenAdult = false;
      // Walk the days from today back to 1999: once adult, never minor again.
      for (let offset = 0; offset < 365 * 27; offset += 1) {
        const [year, month, day] = today.split("-").map(Number);
        const date = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, (day ?? 1) - offset));
        const text = date.toISOString().slice(0, 10);
        const adult = isAdult(text, today);
        if (seenAdult) expect(adult).toBe(true);
        seenAdult ||= adult;
      }
      expect(seenAdult).toBe(true);
    }
  });
});

describe("isAdult against the server date in Asia/Kolkata (AC-3, T-01 to T-05)", () => {
  const today = (instant: string) => todayInZone("Asia/Kolkata", new Date(instant));

  it("T-01 just before IST midnight the 18th birthday has not come", () => {
    expect(isAdult("2008-12-18", today("2026-12-17T18:29:59.999Z"))).toBe(false);
  });
  it("T-02 at IST midnight it has (a UTC date would still say blocked)", () => {
    expect(isAdult("2008-12-18", today("2026-12-17T18:30:00.000Z"))).toBe(true);
    expect(isAdult("2008-12-19", today("2026-12-17T18:30:00.000Z"))).toBe(false);
  });
  it("T-03 and T-04 stay allowed through the IST day", () => {
    expect(isAdult("2008-12-18", today("2026-12-17T23:59:59.000Z"))).toBe(true);
    expect(isAdult("2008-12-18", today("2026-12-18T18:29:59.999Z"))).toBe(true);
  });
  it("T-05 the next IST day lets the next birth date in", () => {
    expect(isAdult("2008-12-19", today("2026-12-18T18:30:00.000Z"))).toBe(true);
  });
});

describe("parseDateOfBirth and checkDateOfBirth (AC-4)", () => {
  const today = "2026-12-18";

  it.each(["1900-01-01", "1990-06-15", "2000-02-29", "2024-02-29", today] as const)(
    "accepts the real date %s",
    (value) => {
      expect(parseDateOfBirth(value, today)).toBe(value);
    },
  );

  it.each([
    "",
    " ",
    "2008-1-5",
    "05/01/2008",
    "2008/01/05",
    "20080105",
    "2008-01-05T00:00:00Z",
    " 2008-01-05",
    "2008-01-05 ",
    "2008-01-05\n",
    "2008-13-01",
    "2008-00-10",
    "2008-02-30",
    "2009-02-29",
    "1900-02-29",
    "2100-02-29",
    "1899-12-31",
    "0000-01-01",
    "10000-01-01",
    "+2008-01-05",
    "２００８-０１-０５",
    "٢٠٠٨-٠١-٠٥",
    "NaN-NaN-NaN",
    "2008-01-05%00",
    "2026-12-19",
    "9999-12-31",
    "__proto__",
    "x".repeat(10_000),
  ])("calls the text %j invalid", (value) => {
    expect(parseDateOfBirth(value, today)).toBeUndefined();
    expect(checkDateOfBirth(value, today)).toBe("invalid");
  });

  it.each([null, undefined, 0, 20080105, true, [], ["1990-01-01"], {}, new Date()])(
    "calls a non-string invalid without throwing",
    (value) => {
      expect(checkDateOfBirth(value, today)).toBe("invalid");
    },
  );

  it("does not call an object with a toString invalid by coercing it", () => {
    expect(checkDateOfBirth({ toString: () => "1990-01-01" }, today)).toBe("invalid");
  });

  it("separates a minor from an invalid date: a young valid date is minor, not invalid", () => {
    expect(checkDateOfBirth(today, today)).toBe("minor");
    expect(checkDateOfBirth("2026-12-17", today)).toBe("minor");
    expect(checkDateOfBirth("2008-12-19", today)).toBe("minor");
    expect(checkDateOfBirth("2008-12-18", today)).toBe("adult");
  });

  it("isDateOfBirthText needs no clock: a future date is fine in the browser", () => {
    expect(isDateOfBirthText("2999-01-01")).toBe(true);
    expect(isDateOfBirthText("1899-12-31")).toBe(false);
  });

  it("answers a one megabyte string quickly", () => {
    const started = performance.now();
    checkDateOfBirth("1".repeat(1_000_000), today);
    expect(performance.now() - started).toBeLessThan(50);
  });
});
