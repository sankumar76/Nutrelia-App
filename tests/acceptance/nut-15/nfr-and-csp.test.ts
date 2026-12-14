import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { buildContentSecurityPolicy } from "@/lib/security-headers";
import { CLS_MAX, DIARY_PATH, LCP_MAX_MS, PROBES, PROBE_NAMES } from "../../../scripts/nfr/budgets";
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
  it("builds locally with the vercel-build chain (migrate, seed, build)", () => {
    expect(raw).toMatch(/npm run vercel-build/);
  });
  it("pins every third-party action to a commit SHA", () => {
    for (const match of raw.matchAll(/uses: ([^\s]+)/g)) {
      expect(match[1]).toMatch(/@[0-9a-f]{40}$/);
    }
  });
  it("limits the job to 10 minutes (a normal run takes under 5)", () => {
    expect(raw).toMatch(/timeout-minutes: 10\b/);
  });
  it("asserts LCP and CLS at error level on the median in the guest pass, and nothing else", () => {
    const assertions = asRecord(asRecord(rc["assert"])["assertions"]);
    expect(Object.keys(assertions).sort()).toEqual([
      "cumulative-layout-shift",
      "largest-contentful-paint",
    ]);
  });
  it("does not assert Lighthouse server-response-time, which includes the emulated latency (R1)", () => {
    expect(raw + JSON.stringify(rc)).not.toContain("server-response-time");
  });
  it("pins the guest LCP assertion to the script's limit", () => {
    const [level, options] = asArray(
      asRecord(asRecord(rc["assert"])["assertions"])["largest-contentful-paint"],
    );
    expect([
      level,
      asRecord(options)["maxNumericValue"],
      asRecord(options)["aggregationMethod"],
    ]).toEqual(["error", LCP_MAX_MS, "median"]);
  });
  it("pins the guest CLS assertion to the script's limit", () => {
    const [level, options] = asArray(
      asRecord(asRecord(rc["assert"])["assertions"])["cumulative-layout-shift"],
    );
    expect([
      level,
      asRecord(options)["maxNumericValue"],
      asRecord(options)["aggregationMethod"],
    ]).toEqual(["error", CLS_MAX, "median"]);
  });
  it("asserts nothing about render delay (Lighthouse does not compute it when throttled)", () => {
    expect(raw + JSON.stringify(rc)).not.toMatch(/render-?delay|lcp-breakdown/i);
  });
  it("uses 3 runs per URL and mobile in both passes", () => {
    const signedIn = asRecord(readJson(".github/lighthouserc.signed-in.json")["ci"]);
    for (const config of [rc, signedIn]) {
      const collect = asRecord(config["collect"]);
      expect([collect["numberOfRuns"], asRecord(collect["settings"])["formFactor"]]).toEqual([
        3,
        "mobile",
      ]);
    }
  });
  it("covers /register and /login in the guest pass", () => {
    const urls = asArray(asRecord(rc["collect"])["url"]).map(String);
    expect(urls.map((url) => new URL(url).pathname)).toEqual(["/register", "/login"]);
  });
  it("covers only the fixed Diary date in the signed-in pass", () => {
    const signedIn = asRecord(readJson(".github/lighthouserc.signed-in.json")["ci"]);
    const urls = asArray(asRecord(signedIn["collect"])["url"]).map(String);
    expect(urls.map((url) => new URL(url).pathname)).toEqual([DIARY_PATH]);
  });
  it("runs a probe for every measured URL, the Diary and the entry point with the session", () => {
    for (const name of PROBE_NAMES) {
      const signedIn = PROBES[name].signedIn;
      expect(raw, name).toMatch(
        signedIn
          ? new RegExp(`for name in[^\\n]*\\b${name}\\b[^\\n]*\\n[^\\n]*\\$COOKIE_HEADER_FILE`)
          : new RegExp(`for name in[^\\n]*\\b${name}\\b`),
      );
    }
  });
  it("proves with curl, before any timing, that the session reaches the Diary", () => {
    expect(raw).toMatch(/Prove the session reaches the Diary/);
    expect(raw).toMatch(/signed_diary=\$\(status -H "@\$COOKIE_HEADER_FILE"/);
  });
  it("runs the summary over both Lighthouse passes and the probes", () => {
    expect(raw).toMatch(
      /nfr-lighthouse\.ts summary lhci-reports\/guest lhci-reports\/signed-in lhci-reports\/probes /,
    );
  });
  it("fails the job unless the guest pass, signed-in pass, probes, redaction and summary all succeeded", () => {
    for (const outcome of ["guest", "signed", "probe", "redact", "summary"]) {
      expect(raw).toContain(`steps.${outcome}.outcome`);
      expect(raw).toMatch(new RegExp(`\\[ "\\$${outcome.toUpperCase()}" = "success" \\]`));
    }
  });
  it("uploads the reports only when the redaction succeeded (SEC-01)", () => {
    const jobs = asRecord(workflow["jobs"]);
    const steps = asArray(asRecord(jobs["lighthouse"])["steps"]).map(asRecord);
    const upload = steps.find((step) =>
      String(step["uses"]).startsWith("actions/upload-artifact@"),
    );
    expect(String(upload?.["if"])).toContain("steps.redact.outcome == 'success'");
  });
  it("keeps the session proof, probes and passes ahead of the upload", () => {
    expect(raw.indexOf("Prove the session reaches the Diary")).toBeLessThan(
      raw.indexOf("id: probe"),
    );
    expect(raw.indexOf("id: redact")).toBeLessThan(raw.indexOf("actions/upload-artifact@"));
  });
});
