import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { buildContentSecurityPolicy } from "@/lib/security-headers";
import { asArray, asRecord, asString, readJson, readText } from "../../support/files";

// NUT-15 G-01 (CSP text, ADR-007, C30) and G-09 (the dispatch-only NFR workflow, C32, OQ-11).
// C51 (GitHub #70, architecture v1.0.9 section 7) changed what the workflow measures: a guest pass
// (/register, /login), a signed-in pass (the fixed Diary date) and an entry-point step for `/`.

function directive(csp: string, name: string): string[] {
  const entry = csp.split("; ").find((part) => part.startsWith(`${name} `));
  return entry === undefined ? [] : entry.slice(name.length + 1).split(" ");
}

describe("G-01 CSP builder (production)", () => {
  const csp = buildContentSecurityPolicy({ nonce: "NONCE123", isDevelopment: false });

  it("has style-src-attr 'unsafe-inline' exactly once and nothing else on it", () => {
    expect(csp.match(/style-src-attr/g)).toHaveLength(1);
    expect(directive(csp, "style-src-attr")).toEqual(["'unsafe-inline'"]);
  });
  it("keeps style-src nonce-only with no unsafe-inline, and has no style-src-elem relaxation", () => {
    expect(directive(csp, "style-src")).toEqual(["'self'", "'nonce-NONCE123'"]);
    expect(csp).not.toContain("style-src-elem");
  });
  it("leaves script-src strict", () => {
    expect(directive(csp, "script-src")).toEqual([
      "'self'",
      "'nonce-NONCE123'",
      "'strict-dynamic'",
    ]);
    expect(csp).not.toContain("'unsafe-eval'");
  });
  it("never puts a nonce or hash on style-src-attr (it would disable unsafe-inline)", () => {
    expect(directive(csp, "style-src-attr").join(" ")).not.toMatch(/nonce-|sha(256|384|512)-/);
  });
  it("uses a different value for a different nonce, so the nonce is per request", () => {
    const other = buildContentSecurityPolicy({ nonce: "OTHER", isDevelopment: false });
    expect(other).not.toBe(csp);
  });
  it("lists no third-party origin (NFR-04)", () => {
    expect(csp).not.toMatch(/https?:\/\//);
  });
});

describe("G-09 .github/workflows/nfr.yml", () => {
  const workflow = asRecord(parse(readText(".github/workflows/nfr.yml")));
  const raw = readText(".github/workflows/nfr.yml");
  const rc = asRecord(readJson(".github/lighthouserc.json")["ci"]);

  it("runs by hand only and holds no write permission or secret", () => {
    const triggers = asRecord(workflow["on"]);
    expect(Object.keys(triggers)).toEqual(["workflow_dispatch"]);
    expect(asRecord(workflow["permissions"])).toEqual({ contents: "read" });
    expect(raw).not.toMatch(/secrets\./);
  });
  it("pins @lhci/cli to an exact version run through npx, not a dependency", () => {
    expect(raw).toMatch(/npx (--yes )?@lhci\/cli@\d+\.\d+\.\d+ /);
    expect(raw).not.toMatch(/@lhci\/cli@(latest|\^|~|\*)/);
    const pkg = readText("package.json");
    expect(pkg).not.toContain("@lhci/cli");
  });
  it("keeps reports as a 7-day artifact, never temporary-public-storage", () => {
    expect(raw).toMatch(/retention-days: 7/);
    expect(raw).not.toContain("temporary-public-storage");
    expect(asString(asRecord(rc["upload"])["target"])).toBe("filesystem");
  });
  it("builds locally (the vercel-build chain: migrate, seed, build) and every third-party action is pinned to a commit SHA", () => {
    expect(raw).toMatch(/npm run (vercel-)?build/);
    for (const match of raw.matchAll(/uses: ([^\s]+)/g)) {
      expect(match[1]).toMatch(/@[0-9a-f]{40}$/);
    }
  });
  it("asserts exactly LCP <= 2000, CLS <= 0.1 and server response <= 600 at error level, on the median", () => {
    const assertions = asRecord(asRecord(rc["assert"])["assertions"]);
    const expected: Record<string, number> = {
      "largest-contentful-paint": 2000,
      "cumulative-layout-shift": 0.1,
      "server-response-time": 600,
    };
    expect(Object.keys(assertions).sort()).toEqual(Object.keys(expected).sort());
    for (const [name, limit] of Object.entries(expected)) {
      const [level, options] = asArray(assertions[name]);
      expect(level).toBe("error");
      expect(asRecord(options)["maxNumericValue"]).toBe(limit);
      expect(asRecord(options)["aggregationMethod"]).toBe("median");
    }
  });
  it("asserts nothing about render delay (Lighthouse does not compute it when throttled)", () => {
    expect(raw + JSON.stringify(rc)).not.toMatch(/render-?delay|lcp-breakdown/i);
  });
  it("uses 3 runs per URL, mobile, in both passes, and covers the guest pages and a fixed Diary date", () => {
    const signedIn = asRecord(readJson(".github/lighthouserc.signed-in.json")["ci"]);
    for (const config of [rc, signedIn]) {
      const collect = asRecord(config["collect"]);
      expect(collect["numberOfRuns"]).toBe(3);
      expect(asRecord(collect["settings"])["formFactor"]).toBe("mobile");
    }
    const guestUrls = asArray(asRecord(rc["collect"])["url"]).map(String);
    expect(guestUrls.some((url) => url.endsWith("/register"))).toBe(true);
    expect(guestUrls.some((url) => url.endsWith("/login"))).toBe(true);
    const diaryUrls = asArray(asRecord(signedIn["collect"])["url"]).map(String);
    expect(diaryUrls.some((url) => url.endsWith("/diary/2026-11-18"))).toBe(true);
    // The entry point `/` is checked by its own step (a Cookie header does not survive its redirect).
    expect(raw).toMatch(/nfr-lighthouse\.ts entry /);
  });
});
