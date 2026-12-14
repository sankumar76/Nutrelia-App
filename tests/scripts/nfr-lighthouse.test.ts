import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  GUEST_PLANS,
  SIGNED_IN_PLANS,
  containsSecret,
  judgePage,
  judgePass,
  median,
  readRun,
  readRuns,
  readSessionCookie,
  redactDirectory,
  redactText,
  withSession,
  type PagePlan,
  type RunMetrics,
} from "../../scripts/nfr-lighthouse";

// C51 (GitHub #70): the judging and redaction logic of nfr.yml. Synthetic values only.

const dirs: string[] = [];
afterAll(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});
function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "nutrelia-nfr-"));
  dirs.push(dir);
  return dir;
}

const DIARY = SIGNED_IN_PLANS[0] as PagePlan;
const ROOT = SIGNED_IN_PLANS[1] as PagePlan;

function run(requestedPath: string, finalPath: string, over: Partial<RunMetrics> = {}): RunMetrics {
  return {
    requestedPath,
    finalPath,
    lcp: 1500,
    cls: 0,
    ttfb: 200,
    runtimeError: undefined,
    ...over,
  };
}
const three = (make: (i: number) => RunMetrics): RunMetrics[] => [0, 1, 2].map(make);

describe("median", () => {
  it("takes the middle of an odd list and the mean of the middle two of an even list", () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(median([])).toBeUndefined();
  });
});

describe("readRun", () => {
  const lhr = {
    requestedUrl: "http://localhost:3100/",
    finalDisplayedUrl: "http://localhost:3100/diary/2026-12-14",
    finalUrl: "http://localhost:3100/login",
    audits: {
      "largest-contentful-paint": { numericValue: 1234 },
      "cumulative-layout-shift": { numericValue: 0.01 },
      "server-response-time": { numericValue: 88 },
    },
  };
  it("prefers the displayed final URL and reads the three audits", () => {
    expect(readRun(lhr)).toEqual({
      requestedPath: "/",
      finalPath: "/diary/2026-12-14",
      lcp: 1234,
      cls: 0.01,
      ttfb: 88,
      runtimeError: undefined,
    });
  });
  it("falls back to finalUrl and reports a runtime error", () => {
    const result = readRun({
      ...lhr,
      finalDisplayedUrl: undefined,
      runtimeError: { code: "ERRORED_DOCUMENT_REQUEST" },
    });
    expect(result?.finalPath).toBe("/login");
    expect(result?.runtimeError).toBe("ERRORED_DOCUMENT_REQUEST");
  });
  it("ignores JSON that is not a Lighthouse result (the LHCI manifest)", () => {
    expect(readRun([{ url: "x", jsonPath: "y" }])).toBeUndefined();
    expect(readRun(null)).toBeUndefined();
  });
});

describe("judgePage: the signed-in pass", () => {
  it("passes three runs that end on the Diary within budget", () => {
    const result = judgePage(
      DIARY,
      three(() => run(DIARY.requested, "/diary/2026-11-18")),
    );
    expect(result.failures).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.lcp).toBe(1500);
  });

  it("fails when a run ends on /login: no silent pass on the login page (C51)", () => {
    const runs = three((i) => run(DIARY.requested, i === 1 ? "/login" : "/diary/2026-11-18"));
    const result = judgePage(DIARY, runs);
    expect(result.failures).toHaveLength(1);
    expect(result.failures[0]).toContain("ended on /login");
  });

  it("fails `/` when the redirect does not land on a dated Diary", () => {
    for (const final of ["/login", "/diary", "/diary/not-a-date"]) {
      const result = judgePage(
        ROOT,
        three(() => run("/", final)),
      );
      expect(result.failures.length, final).toBeGreaterThan(0);
    }
    expect(
      judgePage(
        ROOT,
        three(() => run("/", "/diary/2026-12-14")),
      ).failures,
    ).toEqual([]);
  });

  it("makes a Diary median over 2000 ms an error and the same on `/` only a warning up to 2600", () => {
    const slow = (path: string, final: string) => three(() => run(path, final, { lcp: 2300 }));
    expect(judgePage(DIARY, slow(DIARY.requested, "/diary/2026-11-18")).failures).toHaveLength(1);
    const root = judgePage(ROOT, slow("/", "/diary/2026-12-14"));
    expect(root.failures).toEqual([]);
    expect(root.warnings).toEqual([]);
    const tooSlow = judgePage(
      ROOT,
      three(() => run("/", "/diary/2026-12-14", { lcp: 2700 })),
    );
    expect(tooSlow.failures).toEqual([]);
    expect(tooSlow.warnings).toHaveLength(1);
  });

  it("judges the median, so one slow run does not fail the URL", () => {
    const lcps = [1900, 5000, 1800];
    const runs = three((i) => run(DIARY.requested, "/diary/2026-11-18", { lcp: lcps[i] }));
    expect(judgePage(DIARY, runs).failures).toEqual([]);
  });

  it("fails on a missing run, a runtime error and a missing metric", () => {
    expect(judgePage(DIARY, [run(DIARY.requested, "/diary/2026-11-18")]).failures[0]).toContain(
      "1 runs, expected 3",
    );
    const errored = three(() => run(DIARY.requested, "/diary/2026-11-18", { runtimeError: "X" }));
    expect(judgePage(DIARY, errored).failures.join()).toContain("runtime error X");
    const blank = three(() => run(DIARY.requested, "/diary/2026-11-18", { ttfb: undefined }));
    expect(judgePage(DIARY, blank).failures.join()).toContain("no ttfb");
  });

  it("flags CLS and server response over budget on the Diary", () => {
    const runs = three(() => run(DIARY.requested, "/diary/2026-11-18", { cls: 0.2, ttfb: 700 }));
    expect(judgePage(DIARY, runs).failures).toHaveLength(2);
  });
});

describe("judgePass and the guest plans", () => {
  it("requires /register and /login to answer where they were asked", () => {
    const [register, login] = GUEST_PLANS as [PagePlan, PagePlan];
    const runs = [
      ...three(() => run(register.requested, "/register")),
      ...three(() => run(login.requested, "/diary/2026-12-14")),
    ];
    const verdict = judgePass("Guest", GUEST_PLANS, runs);
    expect(verdict.failures).toHaveLength(3);
    expect(verdict.markdown).toContain("| `/login`");
    expect(verdict.markdown).toContain("FAIL");
  });

  it("renders a PASS row with the medians", () => {
    const verdict = judgePass("Signed-in", SIGNED_IN_PLANS, [
      ...three(() => run(DIARY.requested, "/diary/2026-11-18")),
      ...three(() => run("/", "/diary/2026-12-14")),
    ]);
    expect(verdict.failures).toEqual([]);
    expect(verdict.markdown).toContain("`/diary/2026-12-14`");
    expect(verdict.markdown).toContain("PASS");
  });
});

describe("session handling", () => {
  const COOKIE = "better-auth.session_token";
  const VALUE = "abc123.def%2Bghi%3D";

  it("reads the header file and refuses a malformed one without echoing it", () => {
    const dir = tempDir();
    const good = join(dir, "good.txt");
    writeFileSync(good, `Cookie: ${COOKIE}=${VALUE}\n`);
    expect(readSessionCookie(good)).toEqual({ name: COOKIE, value: VALUE });
    const bad = join(dir, "bad.txt");
    writeFileSync(bad, `Authorization: ${VALUE}\n`);
    expect(() => readSessionCookie(bad)).toThrow(/does not hold one/);
    expect(() => readSessionCookie(bad)).not.toThrow(new RegExp(VALUE));
  });

  it("adds extraHeaders as a JSON string and keeps the committed settings", () => {
    const merged = withSession(
      { ci: { collect: { url: ["u"], settings: { preset: "perf" } }, upload: { target: "x" } } },
      { name: COOKIE, value: VALUE },
    ) as { ci: { collect: { settings: Record<string, string>; url: string[] }; upload: unknown } };
    expect(merged.ci.collect.url).toEqual(["u"]);
    expect(merged.ci.collect.settings["preset"]).toBe("perf");
    expect(JSON.parse(merged.ci.collect.settings["extraHeaders"] as string)).toEqual({
      Cookie: `${COOKIE}=${VALUE}`,
    });
    expect(merged.ci.upload).toEqual({ target: "x" });
  });

  it("rejects a config without ci.collect", () => {
    expect(() => withSession({}, { name: COOKIE, value: VALUE })).toThrow(/no ci.collect/);
    expect(() => withSession(null, { name: COOKIE, value: VALUE })).toThrow(/not a JSON/);
  });

  it("redacts every spelling of the value, in text and in files, and checks again", () => {
    const text = `a ${VALUE} b ${decodeURIComponent(VALUE)} c ${encodeURIComponent(VALUE)}`;
    expect(containsSecret(text, VALUE)).toBe(true);
    expect(redactText(text, VALUE)).toBe("a [redacted] b [redacted] c [redacted]");

    const dir = tempDir();
    mkdirSync(join(dir, "nested"));
    writeFileSync(
      join(dir, "lhr-1.json"),
      JSON.stringify({
        configSettings: { extraHeaders: JSON.stringify({ Cookie: `${COOKIE}=${VALUE}` }) },
      }),
    );
    writeFileSync(
      join(dir, "nested", "lhr-1.html"),
      `<script>{"Cookie":"${COOKIE}=${VALUE}"}</script>`,
    );
    writeFileSync(join(dir, "clean.txt"), "nothing here");
    expect(redactDirectory(dir, VALUE)).toEqual([]);
    expect(readFileSync(join(dir, "lhr-1.json"), "utf8")).toContain("[redacted]");
    expect(readFileSync(join(dir, "lhr-1.json"), "utf8")).not.toContain("abc123");
    expect(readFileSync(join(dir, "nested", "lhr-1.html"), "utf8")).not.toContain("abc123");
  });

  it("reads runs from a directory and returns none for a missing one", () => {
    const dir = tempDir();
    writeFileSync(join(dir, "manifest.json"), JSON.stringify([{ url: "x" }]));
    writeFileSync(
      join(dir, "lhr-1.json"),
      JSON.stringify({
        requestedUrl: "http://localhost:3100/login",
        finalUrl: "http://localhost:3100/login",
        audits: {},
      }),
    );
    expect(readRuns(dir)).toHaveLength(1);
    expect(readRuns(join(dir, "missing"))).toEqual([]);
  });
});
