/** A piece of a message body: plain text or an `http(s)` link. */
export type BodySegment =
  | { readonly kind: "text"; readonly value: string }
  | { readonly kind: "link"; readonly value: string };

// Starts at `http://` or `https://` and stops at whitespace, angle brackets and quotes, so a URL
// cannot swallow the markup or attribute value around it.
const URL_CANDIDATE = /https?:\/\/[^\s<>"'`]+/gi;
const TRAILING_PUNCTUATION = ".,;:!?";
/**
 * Longest text treated as a URL; a longer run stays plain text. 2,048 characters is the practical
 * limit browsers and servers accept, and the cap keeps one huge body from costing more than a
 * linear pass.
 */
const MAX_URL_LENGTH = 2_048;

/**
 * Drops sentence punctuation and an unmatched `)` from the end, as in "(see https://a.test/x).".
 * One pass: the parentheses are counted once and adjusted as characters are dropped.
 */
function trimTrailing(candidate: string): string {
  let open = 0;
  let close = 0;
  for (const character of candidate) {
    if (character === "(") open += 1;
    else if (character === ")") close += 1;
  }
  let end = candidate.length;
  while (end > 0) {
    const last = candidate.charAt(end - 1);
    if (TRAILING_PUNCTUATION.includes(last)) end -= 1;
    else if (last === ")" && close > open) {
      close -= 1;
      end -= 1;
    } else break;
  }
  return candidate.slice(0, end);
}

function isWebUrl(candidate: string): boolean {
  if (!URL.canParse(candidate)) return false;
  const { protocol, hostname } = new URL(candidate);
  return (protocol === "http:" || protocol === "https:") && hostname !== "";
}

/**
 * Splits plain text into text and link segments. Only `http` and `https` URLs become links;
 * `mailto:`, `javascript:`, `www.` text and everything else stays text. The result is data for
 * React to render as elements, never HTML, so the body cannot inject markup (AC-4).
 */
export function splitLinks(text: string): BodySegment[] {
  const segments: BodySegment[] = [];
  let cursor = 0;
  for (const match of text.matchAll(URL_CANDIDATE)) {
    if (match[0].length > MAX_URL_LENGTH) continue;
    const url = trimTrailing(match[0]);
    if (!isWebUrl(url)) continue;
    if (match.index > cursor)
      segments.push({ kind: "text", value: text.slice(cursor, match.index) });
    segments.push({ kind: "link", value: url });
    cursor = match.index + url.length;
  }
  if (cursor < text.length) segments.push({ kind: "text", value: text.slice(cursor) });
  return segments;
}
