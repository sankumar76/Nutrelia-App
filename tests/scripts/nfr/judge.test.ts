import { describe, expect, it } from "vitest";
import { DIARY_PLAN, GUEST_PLANS, LOGIN_PLAN, REGISTER_PLAN } from "../../../scripts/nfr/budgets";
import { estimateEntryLcp } from "../../../scripts/nfr/entry";
import { judgePage, judgePass } from "../../../scripts/nfr/judge";
import { median, readRun, spread } from "../../../scripts/nfr/runs";
import { probeRecord, run, threeRuns } from "./support";

const DIARY = DIARY_PLAN.requested;
const diaryRuns = (over: Parameters<typeof run>[2] = {}) =>
  threeRuns(() => run(DIARY, "/diary/2026-11-18", over));

describe("statistics", () => {
  it("takes the middle of an odd count", () => {
    expect(median([5, 1, 3])).toBe(3);
  });
  it("takes the mean of the middle two of an even count", () => {
    expect(median([4, 1, 2, 3])).toBe(2.5);
  });
  it("has no median of nothing", () => {
    expect(median([])).toBeUndefined();
  });
  it("reports min, median and max", () => {
    expect(spread([1900, 5000, 1800])).toEqual({ min: 1800, median: 1900, max: 5000 });
  });
});

describe("readRun", () => {
  const report = {
    requestedUrl: "http://localhost:3100/",
    finalDisplayedUrl: "http://localhost:3100/diary/2026-12-14",
    finalUrl: "http://localhost:3100/login",
    audits: {
      "largest-contentful-paint": { numericValue: 1234 },
      "cumulative-layout-shift": { numericValue: 0.01 },
      "server-response-time": { numericValue: 563 },
    },
    configSettings: { throttlingMethod: "devtools", throttling: { requestLatencyMs: 562.5 } },
  };
  it("prefers the displayed final URL", () => {
    expect(readRun(report)?.finalPath).toBe("/diary/2026-12-14");
  });
  it("falls back to finalUrl", () => {
    expect(readRun({ ...report, finalDisplayedUrl: undefined })?.finalPath).toBe("/login");
  });
  it("reads the three audits and the throttling settings", () => {
    expect(readRun(report)).toMatchObject({
      lcp: 1234,
      cls: 0.01,
      serverResponse: 563,
      throttlingMethod: "devtools",
      requestLatencyMs: 562.5,
    });
  });
  it("reports a runtime error and ignores NO_ERROR", () => {
    expect(
      readRun({ ...report, runtimeError: { code: "ERRORED_DOCUMENT_REQUEST" } })?.runtimeError,
    ).toBe("ERRORED_DOCUMENT_REQUEST");
    expect(
      readRun({ ...report, runtimeError: { code: "NO_ERROR" } })?.runtimeError,
    ).toBeUndefined();
  });
  it("ignores JSON that is not a Lighthouse result (the Lighthouse CI manifest)", () => {
    expect(readRun([{ url: "x", jsonPath: "y" }])).toBeUndefined();
  });
});

describe("judgePage: the guards on every run (C51)", () => {
  it("passes three runs that end on the Diary within budget", () => {
    const result = judgePage(DIARY_PLAN, diaryRuns());
    expect([result.failures, result.warnings]).toEqual([[], []]);
  });
  it("fails when a run ends on /login: no silent pass on the login page", () => {
    const runs = threeRuns((i) => run(DIARY, i === 1 ? "/login" : "/diary/2026-11-18"));
    expect(judgePage(DIARY_PLAN, runs).failures).toEqual([
      expect.stringContaining("ended on /login"),
    ]);
  });
  it("fails when the Diary run ends on another Diary date", () => {
    const runs = threeRuns(() => run(DIARY, "/diary/2026-11-19"));
    expect(judgePage(DIARY_PLAN, runs).failures.length).toBeGreaterThan(0);
  });
  it("fails on a missing run", () => {
    const result = judgePage(DIARY_PLAN, diaryRuns().slice(0, 1));
    expect(result.failures[0]).toContain("1 runs, expected 3");
  });
  it("fails on a runtime error", () => {
    const result = judgePage(DIARY_PLAN, diaryRuns({ runtimeError: "ERRORED_DOCUMENT_REQUEST" }));
    expect(result.failures.join()).toContain("runtime error ERRORED_DOCUMENT_REQUEST");
  });
  it("fails when LCP is missing", () => {
    expect(judgePage(DIARY_PLAN, diaryRuns({ lcp: undefined })).failures.join()).toContain(
      "no lcp",
    );
  });
  it("fails when CLS is missing", () => {
    expect(judgePage(DIARY_PLAN, diaryRuns({ cls: undefined })).failures.join()).toContain(
      "no cls",
    );
  });
  it("counts only the runs that asked for the URL", () => {
    const other = threeRuns(() => run("/register", "/register"));
    expect(judgePage(DIARY_PLAN, [...diaryRuns(), ...other]).runs).toBe(3);
  });
});

describe("judgePage: the throttling method guard (R2)", () => {
  it("fails when the method is not devtools", () => {
    const result = judgePage(DIARY_PLAN, diaryRuns({ throttlingMethod: "simulate" }));
    expect(result.failures.join()).toContain("throttling is simulate");
  });
  it("fails when the method is missing", () => {
    const result = judgePage(DIARY_PLAN, diaryRuns({ throttlingMethod: undefined }));
    expect(result.failures.length).toBeGreaterThan(0);
  });
  it("fails when the request latency is missing", () => {
    const result = judgePage(DIARY_PLAN, diaryRuns({ requestLatencyMs: undefined }));
    expect(result.failures.join()).toContain("requestLatencyMs undefined");
  });
});

describe("judgePage: LCP and CLS limits", () => {
  it("passes an LCP median of exactly 2,000 ms (the limit is inclusive)", () => {
    expect(judgePage(DIARY_PLAN, diaryRuns({ lcp: 2000 })).failures).toEqual([]);
  });
  it("fails an LCP median of 2,001 ms: the NFR-01 Major, Sev-2 by the C38 rule", () => {
    const result = judgePage(DIARY_PLAN, diaryRuns({ lcp: 2001 }));
    expect(result.failures).toEqual([expect.stringContaining("median lcp 2001ms is over 2000ms")]);
  });
  it("judges the median, so one slow run does not fail the URL", () => {
    const lcps = [1900, 5000, 1800];
    const runs = threeRuns((i) => run(DIARY, "/diary/2026-11-18", { lcp: lcps[i] }));
    expect(judgePage(DIARY_PLAN, runs).failures).toEqual([]);
  });
  it("passes a CLS median of exactly 0.1", () => {
    expect(judgePage(DIARY_PLAN, diaryRuns({ cls: 0.1 })).failures).toEqual([]);
  });
  it("fails a CLS median of 0.101", () => {
    expect(judgePage(DIARY_PLAN, diaryRuns({ cls: 0.101 })).failures).toEqual([
      expect.stringContaining("median cls 0.101 is over 0.1"),
    ]);
  });
});

describe("judgePage: 1.2 x baseline LCP warning (R4)", () => {
  it("does not warn at 1.2 x the Diary baseline (1,623.6 ms)", () => {
    expect(judgePage(DIARY_PLAN, diaryRuns({ lcp: 1623 })).warnings).toEqual([]);
  });
  it("warns, and does not fail, above 1.2 x the Diary baseline", () => {
    const result = judgePage(DIARY_PLAN, diaryRuns({ lcp: 1625 }));
    expect(result.warnings).toEqual([expect.stringContaining("1.2 x the runner baseline 1353ms")]);
    expect(result.failures).toEqual([]);
  });
  it("warns /login above 1.2 x its own baseline (1,608 ms)", () => {
    const login = threeRuns(() => run("/login", "/login", { lcp: 1620 }));
    expect(judgePage(LOGIN_PLAN, login).warnings).toHaveLength(1);
  });
  it("does not warn /register at the same LCP, because its baseline is higher (1,654.8 ms)", () => {
    const register = threeRuns(() => run("/register", "/register", { lcp: 1620 }));
    expect(judgePage(REGISTER_PLAN, register).warnings).toEqual([]);
  });
});

describe("judgePage: server response is a diagnostic (R1)", () => {
  it("never fails or warns on Lighthouse's own server response", () => {
    const result = judgePage(DIARY_PLAN, diaryRuns({ serverResponse: 9999 }));
    expect([result.failures, result.warnings]).toEqual([[], []]);
  });
  it("reports the median of it", () => {
    expect(judgePage(DIARY_PLAN, diaryRuns({ serverResponse: 563 })).serverResponse).toBe(563);
  });
});

describe("judgePass", () => {
  it("fails the guest pass when every /login run ends on a Diary", () => {
    const runs = [
      ...threeRuns(() => run("/register", "/register")),
      ...threeRuns(() => run("/login", "/diary/2026-12-14")),
    ];
    expect(judgePass(GUEST_PLANS, runs).failures).toHaveLength(3);
  });
  it("collects one result per plan", () => {
    expect(judgePass(GUEST_PLANS, []).results.map((result) => result.requested)).toEqual([
      "/register",
      "/login",
    ]);
  });
});

describe("estimateEntryLcp (R4: information only)", () => {
  const diary = judgePage(DIARY_PLAN, diaryRuns({ lcp: 1353 }));
  it("adds the Diary LCP median, the emulated request latency and the hop median", () => {
    expect(estimateEntryLcp(diary, probeRecord("entry", { medianMs: 12 }))).toBe(1353 + 562.5 + 12);
  });
  it("does not depend on Lighthouse's server response", () => {
    const other = judgePage(DIARY_PLAN, diaryRuns({ lcp: 1353, serverResponse: 100 }));
    expect(estimateEntryLcp(other, probeRecord("entry", { medianMs: 12 }))).toBe(1927.5);
  });
  it("is undefined without the hop", () => {
    expect(estimateEntryLcp(diary, undefined)).toBeUndefined();
  });
  it("is undefined without the Diary", () => {
    expect(estimateEntryLcp(undefined, probeRecord("entry"))).toBeUndefined();
  });
});
