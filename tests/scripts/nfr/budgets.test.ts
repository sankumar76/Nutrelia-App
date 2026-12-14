import { describe, expect, it } from "vitest";
import {
  BASELINE_RUN_ID,
  CLS_MAX,
  DIARY_PATH,
  DIARY_PLAN,
  GUEST_PLANS,
  LCP_BASELINE_FACTOR,
  LCP_MAX_MS,
  LOGIN_PLAN,
  PROBES,
  PROBE_NAMES,
  REGISTER_PLAN,
  RUNS_PER_URL,
  SERVER_RESPONSE_MAX_MS,
  SERVER_RESPONSE_WARN_MS,
  SIGNED_IN_PLANS,
} from "../../../scripts/nfr/budgets";

// C51 (GitHub #70): the numbers of architecture section 7 are pinned here, so a change to a budget
// is a change to a test (a loosened budget must be seen in review).

describe("limits (NFR-01, C32, PRF-04; architecture v1.0.11)", () => {
  it("holds the Diary LCP limit at 2,000 ms", () => {
    expect(LCP_MAX_MS).toBe(2000);
  });
  it("holds the CLS limit at 0.1", () => {
    expect(CLS_MAX).toBe(0.1);
  });
  it("holds the server response error at 600 ms and the warning at 200 ms", () => {
    expect([SERVER_RESPONSE_MAX_MS, SERVER_RESPONSE_WARN_MS]).toEqual([600, 200]);
  });
  it("warns above 1.2 times the runner baseline", () => {
    expect(LCP_BASELINE_FACTOR).toBe(1.2);
  });
  it("judges the median of 3 runs", () => {
    expect(RUNS_PER_URL).toBe(3);
  });
});

describe("runner baselines (run 49293152104)", () => {
  it("names the run the baselines come from", () => {
    expect(BASELINE_RUN_ID).toBe("49293152104");
  });
  it("records the Diary, register and login LCP medians of that run", () => {
    expect([DIARY_PLAN, REGISTER_PLAN, LOGIN_PLAN].map((plan) => plan.lcpBaselineMs)).toEqual([
      1353, 1379, 1340,
    ]);
  });
  it("keeps every baseline under the error limit", () => {
    for (const plan of [...GUEST_PLANS, ...SIGNED_IN_PLANS]) {
      expect(plan.lcpBaselineMs).toBeLessThan(LCP_MAX_MS);
    }
  });
});

describe("plans", () => {
  it("measures the binding NFR-01 URL signed in and must end on exactly that Diary", () => {
    expect(SIGNED_IN_PLANS).toEqual([DIARY_PLAN]);
    expect(DIARY_PLAN.requested).toBe("/diary/2026-11-18");
    expect(DIARY_PLAN.finalPath.test("/diary/2026-11-18")).toBe(true);
    expect(DIARY_PLAN.finalPath.test("/diary/2026-11-19")).toBe(false);
    expect(DIARY_PLAN.finalPath.test("/login")).toBe(false);
  });
  it("measures /register and /login as a guest, each ending where it was asked", () => {
    expect(GUEST_PLANS.map((plan) => plan.requested)).toEqual(["/register", "/login"]);
    expect(LOGIN_PLAN.finalPath.test("/diary/2026-12-14")).toBe(false);
  });
});

describe("probes", () => {
  it("covers every URL of PRF-04 and no other", () => {
    expect([...PROBE_NAMES].sort()).toEqual(["diary", "entry", "login", "not-found", "register"]);
  });
  it("expects a 200 from the signed-in Diary, so a redirect never passes as the page", () => {
    expect(PROBES.diary).toEqual({ path: DIARY_PATH, expectedStatus: 200, signedIn: true });
  });
  it("expects a 307 from the signed-in entry point", () => {
    expect(PROBES.entry).toEqual({ path: "/", expectedStatus: 307, signedIn: true });
  });
  it("expects a 404 for the unknown URL and sends no session to guest pages", () => {
    expect(PROBES["not-found"].expectedStatus).toBe(404);
    expect(
      [PROBES.register, PROBES.login, PROBES["not-found"]].map((spec) => spec.signedIn),
    ).toEqual([false, false, false]);
  });
});
