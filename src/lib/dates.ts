/**
 * Calendar-day helpers for the Diary route (NUT-15). A diary day is a plain `YYYY-MM-DD` string in
 * the user's time zone; no `Date` ever stands for a day, so the viewer's and the server's time
 * zones cannot change which day is shown.
 */

/** The Diary's path; one day lives below it (`/diary/2026-11-18`). */
export const DIARY_ROOT = "/diary";

const DATE_PARAM = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATE_PARAM_LENGTH = 10;
const MIN_YEAR = 1;
const MAX_YEAR = 9999;

/** Written by hand, not by `Intl`, so the text never depends on ICU data ("Sept" in en-GB). */
const MONTH_ABBREVIATIONS = [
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
] as const;

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

/**
 * Today's date in an IANA time zone as `YYYY-MM-DD`.
 * Throws on an unknown zone name or an invalid `now`: there is no silent fallback, because the
 * rule for a missing profile zone belongs to the story that adds `profile.time_zone`.
 */
export function todayInZone(timeZone: string, now: Date = new Date()): string {
  if (Number.isNaN(now.getTime())) throw new RangeError("todayInZone: invalid date");

  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
  } catch (error) {
    throw new RangeError(`todayInZone: unknown time zone "${timeZone}"`, { cause: error });
  }

  const part = (type: "year" | "month" | "day"): string =>
    parts.find((entry) => entry.type === type)?.value ?? "";
  return `${part("year").padStart(4, "0")}-${part("month")}-${part("day")}`;
}

/** The path of one Diary day, for a `YYYY-MM-DD` string that is already known to be valid. */
export function diaryDayPath(day: string): string {
  return `${DIARY_ROOT}/${day}`;
}

/** The path of today's Diary in an IANA time zone: the one rule behind every "open today" link. */
export function todayDiaryPath(timeZone: string, now: Date = new Date()): string {
  return diaryDayPath(todayInZone(timeZone, now));
}

/**
 * True when `value` is a real calendar date written `YYYY-MM-DD`, year 0001 to 9999
 * (proleptic Gregorian). `2024-02-29` is valid, `2026-02-29` and `2026-13-45` are not.
 */
export function isValidDateParam(value: unknown): value is string {
  if (typeof value !== "string" || value.length !== DATE_PARAM_LENGTH) return false;
  const match = DATE_PARAM.exec(value);
  if (match === null) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < MIN_YEAR || year > MAX_YEAR || month < 1 || month > 12) return false;
  return day >= 1 && day <= daysInMonth(year, month);
}

/**
 * True when the date segment of a `/diary/<segment>` path is not valid percent-encoding
 * (`/diary/%`, `/diary/%zz`). Next.js decodes the segment while it matches the route and answers
 * 500 on a decode error before any page code runs (DEF-009), so the proxy checks the raw path
 * first. Only the decode failure (`URIError`) counts; any other error is rethrown.
 */
export function hasMalformedDiaryDate(pathname: string): boolean {
  const prefix = `${DIARY_ROOT}/`;
  if (!pathname.startsWith(prefix)) return false;
  const segment = pathname.slice(prefix.length).split("/", 1)[0] ?? "";
  try {
    decodeURIComponent(segment);
    return false;
  } catch (error) {
    if (error instanceof URIError) return true;
    throw error;
  }
}

/** `2026-11-18` becomes `18 Nov 2026`: day without a leading zero, English month, 4-digit year. */
export function formatDiaryDate(value: string): string {
  if (!isValidDateParam(value)) throw new RangeError("formatDiaryDate: not a calendar date");
  const month = MONTH_ABBREVIATIONS[Number(value.slice(5, 7)) - 1];
  return `${String(Number(value.slice(8, 10)))} ${month ?? ""} ${value.slice(0, 4)}`;
}
