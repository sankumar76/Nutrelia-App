// QA's own statement of the 18+ rule (NUT-19 test design section 1). It is written from the story's
// acceptance criteria, not from `src/lib/age.ts`, and in two different ways that must agree, so an
// error in the oracle shows up as a disagreement and not as a wrong pass. Dates are `YYYY-MM-DD`
// strings; no `Date` object is used, so no time zone can move a result.

function parts(day: string): { y: number; m: number; d: number } {
  const [y = 0, m = 0, d = 0] = day.split("-").map(Number);
  return { y, m, d };
}

export function isLeap(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** O1, tuple form: age in whole years from the (month, day) comparison; 29 Feb counts as 1 Mar when the 18th year has no 29 Feb. */
export function oracleTuples(dateOfBirth: string, today: string): boolean {
  const b = parts(dateOfBirth);
  const t = parts(today);
  const years = t.y - b.y;
  if (years > 18) return true;
  if (years < 18) return false;
  const birthday = b.m === 2 && b.d === 29 && !isLeap(b.y + 18) ? { m: 3, d: 1 } : b;
  return t.m > birthday.m || (t.m === birthday.m && t.d >= birthday.d);
}

/** O2, cutoff form: adult when the date of birth is on or before today's month and day 18 years ago (29 Feb becomes 28 Feb). */
export function oracleCutoff(dateOfBirth: string, today: string): boolean {
  const t = parts(today);
  const monthDay = t.m === 2 && t.d === 29 ? "02-28" : today.slice(5);
  const cutoff = `${String(t.y - 18).padStart(4, "0")}-${monthDay}`;
  return dateOfBirth <= cutoff;
}

const DAY_MS = 86_400_000;

/** The calendar day `offset` days from `day` (UTC arithmetic on a date-only value is exact). */
export function addDays(day: string, offset: number): string {
  const { y, m, d } = parts(day);
  return new Date(Date.UTC(y, m - 1, d) + offset * DAY_MS).toISOString().slice(0, 10);
}

/** The calendar day `years` before `day` (29 Feb clamps to 28 Feb in a year with none). */
export function yearsBefore(day: string, years: number): string {
  const { y, m, d } = parts(day);
  const clamp = m === 2 && d === 29 && !isLeap(y - years);
  return `${String(y - years).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(clamp ? 28 : d).padStart(2, "0")}`;
}

/** Small deterministic generator (mulberry32) so the "random" days are the same on every run. */
export function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
