// A live, rule-based password meter (AC-4). It runs in the browser on every keystroke, so it has no
// word list and makes no request. It is guidance, not a gate: the rules (8 to 128 characters, a
// letter and a number) and the common-password list are enforced on the server.

import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/lib/contracts/auth-fields";

export const STRENGTH_LEVELS = ["empty", "weak", "fair", "good", "strong"] as const;
export type StrengthLevel = (typeof STRENGTH_LEVELS)[number];

export interface PasswordStrength {
  readonly level: StrengthLevel;
  /** 0 (empty) to 4 (strong): `aria-valuenow` of the meter, whose maximum is `STRENGTH_MAX`. */
  readonly score: number;
}

export const STRENGTH_MAX = STRENGTH_LEVELS.length - 1;

const LENGTH_FAIR = PASSWORD_MIN_LENGTH;
/**
 * Characters the meter reads. Anything longer is refused by the rules (and by the server), so a huge
 * paste must cost nothing per keystroke (PRF-05): a character is at most two UTF-16 units.
 */
const SCORED_CHARACTERS = PASSWORD_MAX_LENGTH + 1;
const LENGTH_GOOD = 12;
const LENGTH_STRONG = 16;
/** A run this long of consecutive characters ("12345", "abcde", "edcba") counts as a pattern. */
const SEQUENCE_RUN = 5;

function lengthPoints(length: number): number {
  if (length >= LENGTH_STRONG) return 3;
  if (length >= LENGTH_GOOD) return 2;
  if (length >= LENGTH_FAIR) return 1;
  return 0;
}

/** Lower case, upper case, digit and "anything else" (symbols, spaces, other scripts). */
function characterClasses(characters: readonly string[]): number {
  const found = new Set<string>();
  for (const character of characters) {
    if (/\p{Ll}/u.test(character)) found.add("lower");
    else if (/\p{Lu}/u.test(character)) found.add("upper");
    else if (/\p{Nd}/u.test(character)) found.add("digit");
    else found.add("other");
  }
  return found.size;
}

function classPoints(classes: number): number {
  if (classes >= 4) return 2;
  if (classes >= 2) return 1;
  return 0;
}

/** Mostly the same few characters repeated, such as "aaaaaaaa" or "abababab". */
function isRepetitive(characters: readonly string[]): boolean {
  const distinct = new Set(characters.map((character) => character.toLowerCase())).size;
  return distinct <= Math.max(2, Math.ceil(characters.length / 4));
}

/** Contains a run of consecutive code points going up or down, such as "12345" or "gfedc". */
function hasSequence(characters: readonly string[]): boolean {
  const points = characters.map((character) => character.toLowerCase().codePointAt(0) ?? 0);
  let direction = 0;
  let run = 1;
  for (let index = 1; index < points.length; index += 1) {
    const step = (points[index] ?? 0) - (points[index - 1] ?? 0);
    if (step === 1 || step === -1) {
      run = step === direction ? run + 1 : 2;
      direction = step;
    } else {
      run = 1;
      direction = 0;
    }
    if (run >= SEQUENCE_RUN) return true;
  }
  return false;
}

function patternPenalty(characters: readonly string[]): number {
  if (isRepetitive(characters)) return 2;
  return hasSequence(characters) ? 1 : 0;
}

/**
 * Rates a password. Length gives 0 to 3 points, mixing character classes 0 to 2, and a repeated or
 * sequential pattern takes up to 2 away. Up to 2 points is Weak, 3 Fair, 4 Good, 5 Strong. Nothing
 * under 8 characters can pass Weak, so the meter never praises a password the rules refuse.
 */
export function measurePasswordStrength(password: string): PasswordStrength {
  if (password.length === 0) return { level: "empty", score: 0 };

  const characters = Array.from(password.slice(0, SCORED_CHARACTERS * 2)).slice(
    0,
    SCORED_CHARACTERS,
  );
  const points =
    lengthPoints(characters.length) +
    classPoints(characterClasses(characters)) -
    patternPenalty(characters);

  if (points >= 5) return { level: "strong", score: 4 };
  if (points === 4) return { level: "good", score: 3 };
  if (points === 3) return { level: "fair", score: 2 };
  return { level: "weak", score: 1 };
}
