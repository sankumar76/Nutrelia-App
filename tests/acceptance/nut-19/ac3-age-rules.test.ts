import { describe, expect, it } from "vitest";
import { checkDateOfBirth, isAdult, parseDateOfBirth } from "../../../src/lib/age";
import { todayInZone } from "../../../src/lib/dates";
import { addDays, isLeap, oracleCutoff, oracleTuples, seeded, yearsBefore } from "./age-oracle";

// QA acceptance tests for the pure 18+ rule (NUT-19 AC-3, AC-4). Cases AC3-01, AC3-02, AC3-04,
// AC4-01 of docs/07-qa/NUT-19-test-cases.md. The rule is checked against QA's own oracle (two
// independent forms), never against itself. All dates are synthetic.

const TODAY_ANCHORS = [
  "2026-02-27",
  "2026-02-28",
  "2026-03-01",
  "2026-03-02",
  "2027-02-28",
  "2027-03-01",
  "2028-02-27",
  "2028-02-28",
  "2028-02-29",
  "2028-03-01",
  "2000-02-29",
  "2024-02-29",
  "2100-02-28",
  "2100-03-01",
  "2026-12-18",
  "2027-12-31",
  "2027-01-01",
];

describe("the oracle itself (so a wrong oracle cannot give a wrong pass)", () => {
  it("O1 and O2 agree on every date of birth near the 18th birthday, for 300 seeded days and the anchors", () => {
    const random = seeded(19);
    const todays = [...TODAY_ANCHORS];
    for (let i = 0; i < 300; i += 1) {
      todays.push(addDays("2026-01-01", Math.floor(random() * 365 * 74)));
    }
    let pairs = 0;
    const disagreements: string[] = [];
    for (const today of todays) {
      const edge = yearsBefore(today, 18);
      for (let offset = -1200; offset <= 1200; offset += 1) {
        const dob = addDays(edge, offset);
        if (dob < "1900-01-01") continue;
        pairs += 1;
        if (oracleTuples(dob, today) !== oracleCutoff(dob, today))
          disagreements.push(`${dob} vs ${today}`);
      }
    }
    expect(disagreements).toEqual([]);
    expect(pairs).toBeGreaterThan(700_000);
  });
});

describe("AC3-01 the golden table (D-01 to D-18), including the four AC-3 cases a to d and case e", () => {
  const rows: [string, string, string, boolean][] = [
    ["D-01 AC-3a 18th birthday today", "2008-12-18", "2026-12-18", true],
    ["D-02 AC-3b one day later", "2008-12-19", "2026-12-18", false],
    ["D-03 turned 18 yesterday", "2008-12-17", "2026-12-18", true],
    ["D-04 AC-3c 29 Feb born, today 28 Feb", "2008-02-29", "2026-02-28", false],
    ["D-05 AC-3d 29 Feb born, today 1 Mar", "2008-02-29", "2026-03-01", true],
    ["D-06 29 Feb born, day before D-04", "2008-02-29", "2026-02-27", false],
    ["D-06 29 Feb born, day after D-05", "2008-02-29", "2026-03-02", true],
    ["D-07 1 Mar born, today 28 Feb", "2008-03-01", "2026-02-28", false],
    ["D-07 1 Mar born, today 1 Mar", "2008-03-01", "2026-03-01", true],
    ["D-08 2000-02-29 born, 28 Feb 2018", "2000-02-29", "2018-02-28", false],
    ["D-08 2000-02-29 born, 1 Mar 2018", "2000-02-29", "2018-03-01", true],
    ["D-09 2004-02-29 born, 28 Feb 2022", "2004-02-29", "2022-02-28", false],
    ["D-09 2012-02-29 born, 28 Feb 2030", "2012-02-29", "2030-02-28", false],
    ["D-10 AC-3e 29 Feb born, today 29 Feb 2028 (age 20)", "2008-02-29", "2028-02-29", true],
    ["D-11 AC-3e 1 Mar 2010, today 29 Feb 2028 is blocked", "2010-03-01", "2028-02-29", false],
    ["D-11 AC-3e 28 Feb 2010, today 29 Feb 2028 is allowed", "2010-02-28", "2028-02-29", true],
    ["D-12 28 Feb born, day before in a leap target year", "2010-02-28", "2028-02-27", false],
    ["D-12 28 Feb born, 28 Feb in a leap target year", "2010-02-28", "2028-02-28", true],
    ["D-13 31 Dec born, 31 Dec", "2009-12-31", "2027-12-31", true],
    ["D-13 31 Dec born, the day before", "2009-12-31", "2027-12-30", false],
    ["D-13 1 Jan born, 1 Jan", "2009-01-01", "2027-01-01", true],
    ["D-13 1 Jan born, 31 Dec before", "2009-01-01", "2026-12-31", false],
    ["D-14 30 Apr born, 30 Apr", "2009-04-30", "2027-04-30", true],
    ["D-14 30 Apr born, 29 Apr", "2009-04-30", "2027-04-29", false],
    ["D-15 1900-01-01 has no upper age limit", "1900-01-01", "2026-12-18", true],
    ["D-18 born today (age 0) is blocked", "2026-12-18", "2026-12-18", false],
  ];

  for (const [name, dob, today, adult] of rows) {
    it(`${name}: ${dob} on ${today} is ${adult ? "adult" : "minor"} (developer, O1 and O2 agree)`, () => {
      expect(isAdult(dob, today)).toBe(adult);
      expect(oracleTuples(dob, today)).toBe(adult);
      expect(oracleCutoff(dob, today)).toBe(adult);
      expect(checkDateOfBirth(dob, today)).toBe(adult ? "adult" : "minor");
    });
  }

  it("D-16 and D-17 invalid values are `invalid`, never `minor` and never `adult`", () => {
    const today = "2026-12-18";
    for (const bad of [
      "1899-12-31",
      "1900-02-29",
      "2100-02-29",
      "2009-02-29",
      "0000-01-01",
      "10000-01-01",
      addDays(today, 1),
      "2027-12-18",
      "9999-12-31",
    ]) {
      expect(checkDateOfBirth(bad, today), bad).toBe("invalid");
    }
  });

  it("D-18 today and yesterday are `minor` (valid but young), not `invalid`", () => {
    expect(checkDateOfBirth("2026-12-18", "2026-12-18")).toBe("minor");
    expect(checkDateOfBirth("2026-12-17", "2026-12-18")).toBe("minor");
  });
});

describe("AC3-02 the developer's rule against the oracle, exhaustively near the boundary", () => {
  it("agrees on every date of birth within 1,200 days of the 18th birthday for 300 seeded todays and the anchors, and is monotonic", () => {
    const random = seeded(2026);
    const todays = [...TODAY_ANCHORS];
    for (let i = 0; i < 300; i += 1) {
      todays.push(addDays("2026-01-01", Math.floor(random() * 365 * 74)));
    }
    let mismatches = 0;
    let checked = 0;
    for (const today of todays) {
      const edge = yearsBefore(today, 18);
      let seenAdult = false;
      // Walk from the newest date of birth to the oldest: once an adult appears, every older date is an adult.
      for (let offset = 1200; offset >= -1200; offset -= 1) {
        const dob = addDays(edge, offset);
        if (dob < "1900-01-01") continue;
        checked += 1;
        const expected = oracleTuples(dob, today);
        if (isAdult(dob, today) !== expected) mismatches += 1;
        if (seenAdult) expect(isAdult(dob, today), `monotonic ${dob} on ${today}`).toBe(true);
        if (expected) seenAdult = true;
      }
    }
    expect(checked).toBeGreaterThan(700_000);
    expect(mismatches).toBe(0);
  });

  it("agrees at monthly edges across the whole range 1900 to 2100 (sampled outside the boundary window)", () => {
    const random = seeded(7);
    let mismatches = 0;
    for (let i = 0; i < 20_000; i += 1) {
      const dob = addDays("1900-01-01", Math.floor(random() * 365 * 200));
      const today = addDays("1918-01-01", Math.floor(random() * 365 * 190));
      if (isAdult(dob, today) !== oracleTuples(dob, today)) mismatches += 1;
    }
    expect(mismatches).toBe(0);
  });

  it("every 29 February birth date of a leap year from 1904 to 2096 turns 18 on 1 March, except none is a leap day", () => {
    for (let year = 1904; year <= 2096; year += 4) {
      if (!isLeap(year)) continue;
      const dob = `${String(year)}-02-29`;
      const target = year + 18;
      expect(isLeap(target)).toBe(false); // OQ-1: AC-3 "turning 18 on 29 Feb" cannot happen
      expect(isAdult(dob, `${String(target)}-02-28`), `${dob} on 28 Feb ${String(target)}`).toBe(
        false,
      );
      expect(isAdult(dob, `${String(target)}-03-01`), `${dob} on 1 Mar ${String(target)}`).toBe(
        true,
      );
    }
  });
});

describe("AC3-04 the process time zone and the clock instant do not matter", () => {
  const zones = ["UTC", "Pacific/Kiritimati", "America/Los_Angeles", "Asia/Kolkata"];
  const cases: [string, string][] = [
    ["2008-12-18", "2026-12-18"],
    ["2008-12-19", "2026-12-18"],
    ["2008-02-29", "2026-02-28"],
    ["2008-02-29", "2026-03-01"],
    ["2010-02-28", "2028-02-29"],
    ["2010-03-01", "2028-02-29"],
  ];

  it("gives identical results with TZ set to UTC, Kiritimati (+14), Los Angeles and Kolkata", () => {
    const previous = process.env["TZ"];
    try {
      const results = zones.map((zone) => {
        process.env["TZ"] = zone;
        return cases.map(([dob, today]) => [isAdult(dob, today), checkDateOfBirth(dob, today)]);
      });
      for (const result of results) expect(result).toEqual(results[0]);
    } finally {
      if (previous === undefined) delete process.env["TZ"];
      else process.env["TZ"] = previous;
    }
  });

  it("T-01 to T-06: the IST day comes from the instant (todayInZone) and decides the verdict", () => {
    const rows: [string, string, boolean, boolean][] = [
      // now (UTC), IST date, DOB 2008-12-18 adult?, DOB 2008-12-19 adult?
      ["2026-12-17T18:29:59.999Z", "2026-12-17", false, false],
      ["2026-12-17T18:30:00.000Z", "2026-12-18", true, false],
      ["2026-12-17T23:59:59.000Z", "2026-12-18", true, false],
      ["2026-12-18T18:29:59.999Z", "2026-12-18", true, false],
      ["2026-12-18T18:30:00.000Z", "2026-12-19", true, true],
    ];
    for (const [now, ist, a, b] of rows) {
      const today = todayInZone("Asia/Kolkata", new Date(now));
      expect(today, now).toBe(ist);
      expect(isAdult("2008-12-18", today), `${now} 2008-12-18`).toBe(a);
      expect(isAdult("2008-12-19", today), `${now} 2008-12-19`).toBe(b);
    }
    // T-06: 00:01 IST on 18 Dec, a person born "today in India" is age 0 (minor), not a future date.
    const t6 = todayInZone("Asia/Kolkata", new Date("2026-12-17T18:31:00Z"));
    expect(checkDateOfBirth(t6, t6)).toBe("minor");
  });
});

describe("AC4-01 equivalence and hostile values for parseDateOfBirth and checkDateOfBirth", () => {
  const TODAY = "2026-12-18";
  const invalidStrings = [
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
  ];
  const invalidValues: unknown[] = [
    null,
    undefined,
    0,
    20080105,
    true,
    [],
    ["1990-01-01"],
    {},
    new Date("1990-01-01"),
    { toString: () => "1990-01-01" },
    { valueOf: () => "1990-01-01" },
    Symbol("x"),
    10n,
  ];

  it("returns `invalid` for every malformed, impossible, early, future or non-string value, and never throws", () => {
    for (const value of [...invalidStrings, ...invalidValues]) {
      expect(() => checkDateOfBirth(value, TODAY)).not.toThrow();
      expect(checkDateOfBirth(value, TODAY), typeof value).toBe("invalid");
      expect(parseDateOfBirth(value, TODAY)).toBeUndefined();
    }
  });

  it("accepts real dates: 1900-01-01, 1990-06-15, 2000-02-29, 2024-02-29 (the last is a minor, the rest adults)", () => {
    expect(checkDateOfBirth("1900-01-01", TODAY)).toBe("adult");
    expect(checkDateOfBirth("1990-06-15", TODAY)).toBe("adult");
    expect(checkDateOfBirth("2000-02-29", TODAY)).toBe("adult");
    expect(checkDateOfBirth("2024-02-29", TODAY)).toBe("minor");
  });

  it("answers a 1 MB string and a 10,000-character string quickly and as `invalid`", () => {
    const started = performance.now();
    expect(checkDateOfBirth("2".repeat(1_000_000), TODAY)).toBe("invalid");
    expect(checkDateOfBirth("1990-01-01".repeat(1000), TODAY)).toBe("invalid");
    expect(performance.now() - started).toBeLessThan(50);
  });

  it("fails closed: isAdult is false for anything that is not a real date, and for a bad `today`", () => {
    expect(isAdult("not-a-date", TODAY)).toBe(false);
    expect(isAdult("1990-01-01", "not-a-date")).toBe(false);
    expect(isAdult("1990-01-01", "")).toBe(false);
  });
});
