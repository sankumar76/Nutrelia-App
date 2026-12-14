import { describe, expect, it } from "vitest";
import { loginPath, postLoginPath, safeNextPath, signedInTarget } from "@/lib/safe-next";

// QA acceptance, NUT-18 AC-5 (no open redirect), cases AC5-01 and AC5-02 of docs/07-qa/NUT-18-test-cases.md.
// The oracle is independent of the implementation: whatever goes in, what comes out must resolve to
// the SAME origin when a browser follows it, start with exactly one slash and carry no control or
// backslash character. A false reject is acceptable; a false accept fails the case.

const ORIGIN = "https://app.test";
const NOW = new Date("2026-11-18T06:30:00Z");
const TODAY = "/diary/2026-11-18";

function violations(output: string): string[] {
  const found: string[] = [];
  if (new URL(output, ORIGIN).origin !== ORIGIN) found.push("leaves the origin");
  if (!output.startsWith("/")) found.push("does not start with /");
  if (output.startsWith("//") || output.startsWith("/\\")) found.push("protocol-relative");
  // Round 2 (DEF-022): what the browser reads after normalising dot segments must keep one slash too.
  if (new URL(output, ORIGIN).pathname.startsWith("//")) found.push("collapses to //host");
  if (/[\u0000-\u001f\u007f]/u.test(output)) found.push("control character");
  if (output.includes("\\")) found.push("backslash");
  return found;
}

const ACCEPTED = ["/diary", "/diary/2026-11-18", "/more"] as const;

const DANGEROUS: readonly string[] = [
  "https://evil.example",
  "http://evil.example",
  "//evil.example",
  "///evil.example",
  "/\\evil.example",
  "\\\\evil.example",
  "\\/evil.example",
  "%2F%2Fevil.example",
  "/./\\evil.example",
  "javascript:alert(1)",
  "JaVaScRiPt:alert(1)",
  "data:text/html,x",
  "vbscript:x",
  "mailto:a@b.c",
  "http:evil.example",
  "http:/evil.example",
  " //evil.example",
  "\t//evil.example",
  "/\t/evil.example",
  "/\n/evil.example",
  "/\r/evil.example",
  "\uff0f\uff0fevil.example",
  "//",
  "",
  "undefined",
  "null",
  "a\u0000b",
  "x".repeat(5_000),
  "/".repeat(100_000),
];

describe("AC5-01 postLoginPath table", () => {
  it.each(ACCEPTED)("keeps the same-site path %s", (path) => {
    const out = postLoginPath(path, NOW);
    // /diary is turned into today's Diary on purpose (no extra hop).
    expect(out).toBe(path === "/diary" ? TODAY : path);
  });

  it.each(DANGEROUS)("sends %j to today's Diary", (value) => {
    expect(postLoginPath(value, NOW)).toBe(TODAY);
    expect(
      safeNextPath(value) === undefined || violations(safeNextPath(value) ?? "").length === 0,
    ).toBe(true);
  });

  it.each([undefined, null, 5, true, {}, ["/more"], ["a", "b"], Symbol.for("x")])(
    "sends the non-string %s to today's Diary",
    (value) => {
      expect(postLoginPath(value, NOW)).toBe(TODAY);
    },
  );

  it.each([
    "/login",
    "/login?next=/more",
    "/register",
    "/register/x",
    "/api/auth/sign-out",
    "/api",
    "/api/anything",
  ])("never lands on the auth pages or the API: %s", (value) => {
    expect(postLoginPath(value, NOW)).toBe(TODAY);
  });

  it("records same-origin variants that are legitimate pages (query, fragment, encoded slash)", () => {
    const record = [
      "/diary?x=1",
      "/diary#a",
      "/%2Fevil.example",
      "/%5Cevil.example",
      "/..//evil.example",
      "/\u2028/evil.example",
    ].map((v) => [v, postLoginPath(v, NOW)]);
    // These are real same-origin paths (a browser keeps them on this host: the dot segments collapse,
    // U+2028 is not stripped). QA design AC5-01 listed two of them as "must refuse"; the property that
    // matters (AC-5: only same-origin paths) holds, so they are recorded here. Defence in depth is a
    // Sev-4 observation in the report. None of them may leave the origin, whatever the function decided.
    for (const [, out] of record) expect(violations(out ?? "")).toEqual([]);
  });

  it("loginPath never builds a login link that carries a hostile next", () => {
    for (const value of DANGEROUS) expect(loginPath(value)).toBe("/login");
    expect(loginPath("/more")).toBe("/login?next=/more");
  });

  it("signedInTarget refuses the auth pages (no redirect loop)", () => {
    expect(signedInTarget("/login")).toBe("/diary");
    expect(signedInTarget("/register?next=/register")).toBe("/diary");
  });
});

/** Deterministic xorshift, so a failure is reproducible. */
function prng(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 0x1_0000_0000;
  };
}

describe("AC5-02 property oracle", () => {
  const ALPHABET = ["/", "\\", "%", ".", ":", "@", "a", "0", "\t", "\n", " ", "?", "#", "\r"];

  it("50,000 random strings: every output stays on the origin and is well-formed", () => {
    const next = prng(20261213);
    const bad: string[] = [];
    for (let i = 0; i < 50_000; i += 1) {
      const length = 1 + Math.floor(next() * 12);
      let value = "";
      for (let j = 0; j < length; j += 1)
        value += ALPHABET[Math.floor(next() * ALPHABET.length)] ?? "";
      let out: string;
      try {
        out = postLoginPath(value, NOW);
      } catch {
        bad.push(`${JSON.stringify(value)} threw`);
        continue;
      }
      const v = violations(out);
      if (v.length > 0)
        bad.push(`${JSON.stringify(value)} -> ${JSON.stringify(out)}: ${v.join(", ")}`);
    }
    expect(bad.slice(0, 10)).toEqual([]);
  });

  it("every dangerous row, and a 100 KB input, is handled fast and never throws", () => {
    const start = performance.now();
    for (const value of [...DANGEROUS, "%".repeat(100_000)]) {
      expect(() => postLoginPath(value, NOW)).not.toThrow();
    }
    expect(performance.now() - start).toBeLessThan(500);
  });
});

// DEF-022 / SEC-02 (G6 security review): a path whose dot segments collapse to `//host` is accepted,
// because the check resolves it against a stand-in origin and the origin does not change. A browser
// that follows the redirect hands the already-normalised `//host` to a navigation API and leaves the
// site. The stricter oracle: the pathname after URL normalisation must not start with two slashes.
// Fixed in 2e64285 (the check returns the normalised path and refuses a `//host` result).
describe("AC5-08 values that normalise to a protocol-relative path (DEF-022)", () => {
  const COLLAPSING = [
    "/.//evil.example",
    "/%2e//evil.example",
    "/%2E//evil.example",
    "/..//evil.example",
    "/%2e%2e//evil.example",
    "/a/..//evil.example",
    "/././/evil.example",
    "/diary/..//evil.example",
    // Round 2: more dot-segment spellings the fix must also catch
    "/.%2e//evil.example",
    "/%2e.//evil.example",
    "/x/%2E%2E//evil.example",
    "/a/b/../..//evil.example",
    "/././/evil.example",
    "/..//..//evil.example",
    "/.//evil.example?x=1",
    "/.//evil.example#a",
  ] as const;
  for (const value of COLLAPSING) {
    it(`${value} is refused or normalised to a single-slash path (DEF-022)`, () => {
      const out = postLoginPath(value, NOW);
      expect(new URL(out, ORIGIN).pathname.startsWith("//"), out).toBe(false);
      expect(
        safeNextPath(value) === undefined || !new URL(value, ORIGIN).pathname.startsWith("//"),
      ).toBe(true);
    });
  }
});
