import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  containsSecret,
  readSessionCookie,
  redactDirectory,
  redactText,
  secretForms,
  withSession,
} from "../../../scripts/nfr/session";
import { tempDir } from "./support";

const COOKIE = "better-auth.session_token";
// token.signature, like a Better Auth signed cookie: a 32-character token, then a URL-encoded signature.
const SYNTHETIC_ID = "abcabcabcabcabcabcabcabcabcabcab";
const SIGNATURE = "abc123%2Bdef%2Fghi%3D";
const VALUE = `${SYNTHETIC_ID}.${SIGNATURE}`;

describe("readSessionCookie", () => {
  it("reads the Cookie header line", () => {
    const file = join(tempDir(), "h.txt");
    writeFileSync(file, `Cookie: ${COOKIE}=${VALUE}\n`);
    expect(readSessionCookie(file)).toEqual({ name: COOKIE, value: VALUE });
  });
  it("refuses another header and names the file", () => {
    const file = join(tempDir(), "bad.txt");
    writeFileSync(file, `Authorization: ${VALUE}\n`);
    expect(() => readSessionCookie(file)).toThrow(/does not hold one/);
  });
  it("does not echo the content of a refused file", () => {
    const file = join(tempDir(), "bad.txt");
    writeFileSync(file, `Authorization: ${VALUE}\n`);
    expect(() => readSessionCookie(file)).not.toThrow(new RegExp(SYNTHETIC_ID));
  });
});

describe("withSession", () => {
  const session = { name: COOKIE, value: VALUE };
  const base = {
    ci: { collect: { url: ["u"], settings: { preset: "perf" } }, upload: { target: "x" } },
  };
  const merged = withSession(base, session) as typeof base & {
    ci: { collect: { settings: { extraHeaders: string } } };
  };
  it("adds extraHeaders as a JSON string", () => {
    expect(JSON.parse(merged.ci.collect.settings.extraHeaders)).toEqual({
      Cookie: `${COOKIE}=${VALUE}`,
    });
  });
  it("keeps the committed settings and URLs", () => {
    expect([merged.ci.collect.url, merged.ci.collect.settings.preset]).toEqual([["u"], "perf"]);
  });
  it("keeps the other sections", () => {
    expect(merged.ci.upload).toEqual({ target: "x" });
  });
  it("rejects a config that is not an object", () => {
    expect(() => withSession(null, session)).toThrow(/not a JSON object/);
  });
  it("rejects a config without ci.collect", () => {
    expect(() => withSession({}, session)).toThrow(/no ci.collect/);
  });
});

describe("secretForms (SEC-02)", () => {
  const forms = secretForms(VALUE);
  it("includes the whole value", () => {
    expect(forms).toContain(VALUE);
  });
  it("includes the token part before the signature", () => {
    expect(forms).toContain(SYNTHETIC_ID);
  });
  it("includes the URL-decoded value", () => {
    expect(forms).toContain(decodeURIComponent(VALUE));
  });
  it("includes the JSON-escaped form of a value with a quote and a backslash", () => {
    expect(secretForms('ab"c\\d')).toContain('ab\\"c\\\\d');
  });
  it("lists a longer form before one it contains", () => {
    expect(forms.indexOf(VALUE)).toBeLessThan(forms.indexOf(SYNTHETIC_ID));
  });
  it("does not treat a short first segment as a token", () => {
    expect(secretForms("short.sig")).not.toContain("short");
  });
});

describe("redactText and containsSecret", () => {
  it("replaces the whole value", () => {
    expect(redactText(`a ${VALUE} b`, VALUE)).toBe("a [redacted] b");
  });
  it("replaces the token part when it appears alone", () => {
    expect(redactText(`session ${SYNTHETIC_ID} found`, VALUE)).toBe("session [redacted] found");
  });
  it("replaces the URL-decoded spelling", () => {
    expect(redactText(`x ${decodeURIComponent(VALUE)} y`, VALUE)).toBe("x [redacted] y");
  });
  it("sees a copy in the token form", () => {
    expect(containsSecret(`id=${SYNTHETIC_ID}`, VALUE)).toBe(true);
  });
  it("sees no copy in text without it", () => {
    expect(containsSecret("nothing here", VALUE)).toBe(false);
  });
});

describe("redactDirectory", () => {
  function reportTree(): string {
    const dir = tempDir();
    mkdirSync(join(dir, "nested"));
    const headers = JSON.stringify({ Cookie: `${COOKIE}=${VALUE}` });
    writeFileSync(
      join(dir, "lhr-1.json"),
      JSON.stringify({ configSettings: { extraHeaders: headers } }),
    );
    writeFileSync(
      join(dir, "nested", "lhr-1.html"),
      `<script>{"Cookie":"${COOKIE}=${VALUE}"}</script>`,
    );
    writeFileSync(join(dir, "clean.txt"), "nothing here");
    return dir;
  }
  it("leaves no file holding the value", () => {
    expect(redactDirectory(reportTree(), VALUE)).toEqual([]);
  });
  it("rewrites a JSON report", () => {
    const dir = reportTree();
    redactDirectory(dir, VALUE);
    expect(readFileSync(join(dir, "lhr-1.json"), "utf8")).not.toContain(SYNTHETIC_ID);
  });
  it("rewrites a file in a nested folder", () => {
    const dir = reportTree();
    redactDirectory(dir, VALUE);
    expect(readFileSync(join(dir, "nested", "lhr-1.html"), "utf8")).toContain("[redacted]");
  });
  it("leaves a file without the value as it was", () => {
    const dir = reportTree();
    redactDirectory(dir, VALUE);
    expect(readFileSync(join(dir, "clean.txt"), "utf8")).toBe("nothing here");
  });
});
