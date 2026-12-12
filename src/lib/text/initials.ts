const NAME_SEPARATORS = /[ _.-]+/;
const MAX_PARTS = 2;
const NO_INITIALS = "?";

const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });

/**
 * Initials for the avatar (UX section 4.3 "Initials", PO OQ-9): split the name on space, `_`, `.`
 * and `-`, ignore empty parts, take the first character of each of the first two parts in capitals.
 * One part gives one letter; nothing left gives "?". A "character" is a whole grapheme, so an
 * emoji or a letter with its accent is never cut in half. The same function serves the profile name
 * later, so the rule exists once.
 */
export function getInitials(name: string): string {
  const letters = name
    .split(NAME_SEPARATORS)
    .filter((part) => part !== "")
    .slice(0, MAX_PARTS)
    // `toUpperCase`, not `toLocaleUpperCase`: the result must not depend on the server's locale.
    .map((part) => [...graphemes.segment(part)][0]?.segment.toUpperCase() ?? "");
  return letters.join("") || NO_INITIALS;
}
