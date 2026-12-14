import { isValidDateParam } from "./dates";

/**
 * The 18+ rule (PROF-04, AC-3, AC-4). Dates are plain `YYYY-MM-DD` strings, never `Date` objects:
 * no time zone can move a birthday, and the server decides what "today" is (`todayInZone`), never
 * the browser. This file is pure and holds no message text (NFR-10).
 */

/** The age at which an account may be created. */
export const ADULT_AGE_YEARS = 18;
/** The earliest date of birth accepted (AC-4: "before 1900" is invalid). */
export const EARLIEST_DATE_OF_BIRTH = "1900-01-01";

/** What the server concludes about a submitted date of birth. */
export type DateOfBirthCheck = "adult" | "minor" | "invalid";

const FEBRUARY_29 = "02-29";
const FEBRUARY_28 = "02-28";

/**
 * True when `value` is text of a real calendar date written `YYYY-MM-DD`, from 1900-01-01 on.
 * This is the part of the rule that needs no clock, so the form checks it in the browser too.
 */
export function isDateOfBirthText(value: unknown): value is string {
  return isValidDateParam(value) && value >= EARLIEST_DATE_OF_BIRTH;
}

/**
 * Returns the date of birth when it is a real date from 1900-01-01 up to and including `today`,
 * and `undefined` otherwise (wrong type, bad shape, not a day on the calendar, too early, future).
 */
export function parseDateOfBirth(value: unknown, today: string): string | undefined {
  return isDateOfBirthText(value) && isValidDateParam(today) && value <= today ? value : undefined;
}

/**
 * True when someone born on `dateOfBirth` is 18 or older on `today`. A person turns 18 on the
 * same month and day 18 years later. A 29 February birthday counts on 1 March in a year with no
 * 29 February (AS-PO-02), which is the same as comparing against 28 February when `today` is a
 * leap day: nobody born on 29 February can reach 18 on a leap day. Fails closed: anything that
 * is not a real date is not an adult.
 */
export function isAdult(dateOfBirth: string, today: string): boolean {
  if (!isValidDateParam(dateOfBirth) || !isValidDateParam(today)) return false;
  const monthAndDay = today.slice(5) === FEBRUARY_29 ? FEBRUARY_28 : today.slice(5);
  const year = String(Number(today.slice(0, 4)) - ADULT_AGE_YEARS).padStart(4, "0");
  return dateOfBirth <= `${year}-${monthAndDay}`;
}

/**
 * The server's verdict on a submitted value. A valid date that makes the person under 18 is
 * `minor` (the block message), a missing, malformed, impossible, too early or future one is
 * `invalid` (the field message). `today` is passed in so one request uses one date.
 */
export function checkDateOfBirth(value: unknown, today: string): DateOfBirthCheck {
  const dateOfBirth = parseDateOfBirth(value, today);
  if (dateOfBirth === undefined) return "invalid";
  return isAdult(dateOfBirth, today) ? "adult" : "minor";
}
