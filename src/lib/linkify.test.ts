import { describe, expect, it } from "vitest";
import { splitLinks } from "./linkify";

function links(text: string): string[] {
  return splitLinks(text).flatMap((segment) => (segment.kind === "link" ? [segment.value] : []));
}

describe("splitLinks (NUT-13 AC-4)", () => {
  it("AC-4 returns no segments for empty text", () => {
    expect(splitLinks("")).toEqual([]);
  });

  it("AC-4 returns plain text as one text segment", () => {
    expect(splitLinks("Hello there")).toEqual([{ kind: "text", value: "Hello there" }]);
  });

  it("AC-4 links an https URL with its exact text and keeps the text around it", () => {
    const url = "https://example.test/verify?token=SENTINEL_TOKEN&x=1";
    expect(splitLinks(`Open ${url} now`)).toEqual([
      { kind: "text", value: "Open " },
      { kind: "link", value: url },
      { kind: "text", value: " now" },
    ]);
  });

  it("AC-4 links http URLs and several URLs in one body", () => {
    expect(links("a http://example.test/a b https://example.test/b")).toEqual([
      "http://example.test/a",
      "https://example.test/b",
    ]);
  });

  it("AC-4 matches the scheme case-insensitively", () => {
    expect(links("HTTPS://EXAMPLE.TEST/x")).toEqual(["HTTPS://EXAMPLE.TEST/x"]);
  });

  it.each([
    ["(see https://example.test/a).", "https://example.test/a"],
    ["https://example.test/a.", "https://example.test/a"],
    ["https://example.test/a,", "https://example.test/a"],
    ["https://example.test/a!?", "https://example.test/a"],
    ["https://example.test/a;", "https://example.test/a"],
    ["https://example.test/page_(1)", "https://example.test/page_(1)"],
    ["(https://example.test/page_(1))", "https://example.test/page_(1)"],
  ])("AC-4 excludes trailing punctuation: %s", (text, expected) => {
    expect(links(text)).toEqual([expected]);
  });

  it("AC-4 puts the trailing punctuation back into the following text", () => {
    expect(splitLinks("(see https://example.test/a).")).toEqual([
      { kind: "text", value: "(see " },
      { kind: "link", value: "https://example.test/a" },
      { kind: "text", value: ")." },
    ]);
  });

  it.each([
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "data:text/html,x",
    "vbscript:x",
    "file:///etc/passwd",
    "ftp://example.test/x",
    "//example.test/x",
    "mailto:ana@example.test",
    "www.example.test",
    "https://",
    "https:// example.test",
  ])("AC-4 leaves %j as plain text", (text) => {
    expect(links(text)).toEqual([]);
    expect(splitLinks(text)).toEqual([{ kind: "text", value: text }]);
  });

  it("AC-4 ends a link at a quote or angle bracket so attributes cannot be broken out of", () => {
    expect(links('https://example.test/"onmouseover="x')).toEqual(["https://example.test/"]);
    expect(links("https://example.test/'><script>")).toEqual(["https://example.test/"]);
  });

  it("AC-4 returns HTML as text, never as markup", () => {
    const html = '<script>window.__xss=1</script><img src=x onerror="y">';
    expect(splitLinks(html)).toEqual([{ kind: "text", value: html }]);
  });

  it("AC-4 links a URL of up to 2,048 characters and leaves a longer one as text", () => {
    const prefix = "https://example.test/";
    const longest = `${prefix}${"a".repeat(2_048 - prefix.length)}`;
    expect(links(longest)).toEqual([longest]);
    const tooLong = `${longest}a`;
    expect(links(tooLong)).toEqual([]);
    expect(splitLinks(tooLong)).toEqual([{ kind: "text", value: tooLong }]);
  });

  it("AC-4 handles a very long word", () => {
    expect(links("x".repeat(100_000))).toEqual([]);
  });

  // PRF-01: trimming used to re-count the parentheses after every dropped character (quadratic).
  it.each([
    ["closing parentheses", ")"],
    ["punctuation", "."],
    ["balanced pairs", "()"],
  ])("AC-4 finishes quickly on 50,000 trailing %s", (_name, run) => {
    const text = `see https://example.test/x${run.repeat(50_000)} end`;
    const started = performance.now();
    const segments = splitLinks(text);
    expect(performance.now() - started).toBeLessThan(250);
    expect(segments.map((segment) => segment.value).join("")).toBe(text);
  });

  // PRF-06: the 50,000-character cases above end at the URL cap before the trim runs. This one stays
  // under the URL cap and the body cap, so only a linear trim passes (the quadratic one took
  // about 120 ms here).
  it("AC-4 trims 2,000 trailing parentheses from a URL within the length cap in linear time", () => {
    const text = `see https://example.test/x${")".repeat(2_000)} end`;
    const started = performance.now();
    const segments = splitLinks(text);
    expect(performance.now() - started).toBeLessThan(50);
    expect(segments).toEqual([
      { kind: "text", value: "see " },
      { kind: "link", value: "https://example.test/x" },
      { kind: "text", value: `${")".repeat(2_000)} end` },
    ]);
  });

  it("AC-4 trims a run of unmatched closing parentheses down to the balanced part", () => {
    expect(links(`(https://example.test/a(b)${")".repeat(40)}`)).toEqual([
      "https://example.test/a(b)",
    ]);
  });

  it("AC-4 keeps line breaks inside the text segments", () => {
    expect(splitLinks("one\r\ntwo https://example.test/x\nthree")).toEqual([
      { kind: "text", value: "one\r\ntwo " },
      { kind: "link", value: "https://example.test/x" },
      { kind: "text", value: "\nthree" },
    ]);
  });
});
