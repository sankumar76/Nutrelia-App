/** A piece of a message body: plain text or an `http(s)` link. */
export type BodySegment =
  | { readonly kind: "text"; readonly value: string }
  | { readonly kind: "link"; readonly value: string };

// Starts at `http://` or `https://` and stops at whitespace, angle brackets and quotes, so a URL
// cannot swallow the markup or attribute value around it.
const URL_CANDIDATE = /https?:\/\/[^\s<>"'`]+/gi;
const TRAILING_PUNCTUATION = /[.,;:!?]$/;

function count(text: string, character: string): number {
  return text.split(character).length - 1;
}

/** Drops sentence punctuation and an unmatched `)` from the end, as in "(see https://a.test/x)." */
function trimTrailing(candidate: string): string {
  let url = candidate;
  for (;;) {
    if (TRAILING_PUNCTUATION.test(url)) url = url.slice(0, -1);
    else if (url.endsWith(")") && count(url, ")") > count(url, "(")) url = url.slice(0, -1);
    else return url;
  }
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
