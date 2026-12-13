// "No hex colour outside globals.css" (coding standards section 10, ADR-005, NUT-14 AC-6).
//
// The check matches colour literals only: `#` followed by exactly 3, 4, 6 or 8 hex digits, not
// followed by a word character or `-` and not preceded by `&` or a word character. Anchors such as
// `href="#add-food"` or `#accessibility`, HTML entities (`&#39;`) and SVG references (`url(#id)`)
// are therefore not flagged. A fragment made only of 3, 4, 6 or 8 hex letters, for example
// `href="#face"`, still looks like a colour; name such anchors differently.

const HEX_COLOUR =
  /(?<![&\w])(?<!url\()#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})(?![\w-])/gi;

export interface HexHit {
  readonly line: number;
  readonly text: string;
}

export function findHexColours(source: string): HexHit[] {
  return source
    .split("\n")
    .flatMap((lineText, index) =>
      [...lineText.matchAll(HEX_COLOUR)].map((match) => ({ line: index + 1, text: match[0] })),
    );
}
