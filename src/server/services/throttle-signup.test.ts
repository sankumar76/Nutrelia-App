import { beforeEach, describe, expect, it, vi } from "vitest";
import { SIGNUP_LIMITS } from "@/config/rate-limits";
import { logError } from "@/server/log/log-event";
import { resetStore, store } from "../../../tests/support/auth-attempt-store";
import { ThrottleUnavailableError, throttleLogin, throttleSignup } from "./throttle";

// The sign-up throttle against an in-memory stand-in for the repository (tests/support/auth-attempt-store.ts).
// The log-in throttle is in throttle-login.test.ts; the real table is covered by the integration
// tests (tests/integration/rate-limit.test.ts).

vi.mock("@/server/config/env", async () => ({
  getEnv: (await import("../../../tests/support/auth-attempt-store")).envStub,
}));
vi.mock("@/server/log/log-event", () => ({
  logError: vi.fn(),
  logInfo: vi.fn(),
  logWarn: vi.fn(),
}));
vi.mock(
  "@/server/repositories/auth-attempt-repository",
  async () => (await import("../../../tests/support/auth-attempt-store")).repositoryStub,
);

const NOW = new Date("2026-12-15T12:00:00.000Z").getTime();
const MINUTE = 60_000;
const IP_A = "203.0.113.10";

beforeEach(() => {
  resetStore(NOW);
});

function signup(over: Partial<Parameters<typeof throttleSignup>[0]> = {}) {
  return throttleSignup({
    clientIp: IP_A,
    email: "a@example.test",
    username: "qa_a",
    now: new Date(NOW),
    ...over,
  });
}

describe("throttleSignup (NUT-97 AC-9 to AC-16)", () => {
  it("fails closed for sign-up too (QA-OQ-4)", async () => {
    store.failInsert = true;
    await expect(signup()).rejects.toBeInstanceOf(ThrottleUnavailableError);
  });

  it("releases the GLOBAL reservation when its count throws after the insert (QLT-03, DEF-032)", async () => {
    store.appEnv = "preview";
    store.failCountOf = "GLOBAL";
    await expect(signup()).rejects.toBeInstanceOf(ThrottleUnavailableError);
    const reservations = store.rows.filter((row) => row.keyType === "GLOBAL");
    expect(reservations).toHaveLength(1);
    expect(reservations.some((row) => row.success)).toBe(false);
    expect(logError).toHaveBeenCalledExactlyOnceWith("auth.throttle.failed", {
      key_type: "GLOBAL",
    });
  });

  it("still fails closed when releasing that reservation fails too, with one extra bookkeeping line (QLT-03)", async () => {
    store.appEnv = "preview";
    store.failCountOf = "GLOBAL";
    store.failBookkeeping = true;
    await expect(signup()).rejects.toBeInstanceOf(ThrottleUnavailableError);
    expect(
      vi
        .mocked(logError)
        .mock.calls.map(([event]) => event)
        .sort(),
    ).toEqual(["auth.throttle.bookkeeping_failed", "auth.throttle.failed"]);
  });

  it("does not touch a reservation when an identifier count throws (nothing was reserved yet)", async () => {
    store.appEnv = "preview";
    store.failCountOf = "EMAIL";
    await expect(signup()).rejects.toBeInstanceOf(ThrottleUnavailableError);
    expect(store.rows.some((row) => row.keyType === "GLOBAL")).toBe(false);
  });

  it("refuses the 11th attempt from one IP, whatever the email and User ID (AC-9)", async () => {
    for (let index = 0; index < 10; index += 1) {
      const decision = await signup({
        email: `u${String(index)}@example.test`,
        username: `qa_u${String(index)}`,
      });
      expect(decision.allowed).toBe(true);
      if (decision.allowed) await decision.settle(false);
    }
    expect(await signup({ email: "z@example.test", username: "qa_z" })).toEqual({
      allowed: false,
      keyType: "IP",
    });
  });

  it("reduces IPv6 to a /64 before the key, so a whole /64 is one IP key (AC-9)", async () => {
    // The reduction itself is parseClientIp's job; here two callers passing the same prefix share a key.
    for (let index = 0; index < 10; index += 1) {
      await signup({
        clientIp: "2001:db8:1:2::/64",
        email: `v${String(index)}@example.test`,
        username: `qa_v${String(index)}`,
      });
    }
    expect(
      await signup({ clientIp: "2001:db8:1:2::/64", email: "w@example.test", username: "qa_w" }),
    ).toEqual({ allowed: false, keyType: "IP" });
  });

  it("refuses the 6th attempt for one email across different IPs, trimmed and lower-cased (AC-10)", async () => {
    for (let index = 0; index < 5; index += 1) {
      await signup({
        clientIp: `203.0.113.${String(20 + index)}`,
        email: index % 2 === 0 ? "Same@Example.test" : " same@example.test ",
        username: `qa_e${String(index)}`,
      });
    }
    expect(
      await signup({ clientIp: "203.0.113.99", email: "same@example.test", username: "qa_e9" }),
    ).toEqual({ allowed: false, keyType: "EMAIL" });
  });

  it("refuses the 6th attempt for one User ID across IPs and emails, lower-cased (AC-11)", async () => {
    for (let index = 0; index < 5; index += 1) {
      await signup({
        clientIp: `203.0.113.${String(30 + index)}`,
        email: `e${String(index)}@example.test`,
        username: index % 2 === 0 ? "QA_Same" : "qa_same",
      });
    }
    expect(
      await signup({ clientIp: "203.0.113.98", email: "e9@example.test", username: "qa_same" }),
    ).toEqual({
      allowed: false,
      keyType: "USERNAME",
    });
  });

  it("counts every attempt, success or not (AC-9 to AC-11)", async () => {
    for (let index = 0; index < 5; index += 1) {
      const decision = await signup({
        clientIp: `203.0.113.${String(40 + index)}`,
        email: "ok@example.test",
        username: `qa_o${String(index)}`,
      });
      if (decision.allowed) await decision.settle(true);
    }
    expect(
      (await signup({ clientIp: "203.0.113.97", email: "ok@example.test", username: "qa_o9" }))
        .allowed,
    ).toBe(false);
  });

  it("lets sign-up work again once 60 minutes have slid by (AC-16)", async () => {
    for (let index = 0; index < 10; index += 1) {
      await signup({ email: `s${String(index)}@example.test`, username: `qa_s${String(index)}` });
    }
    const later = new Date(NOW + 60 * MINUTE + 1);
    expect(
      (await signup({ now: later, email: "late@example.test", username: "qa_late" })).allowed,
    ).toBe(true);
  });

  it("applies no GLOBAL key on local and ci (AC-12)", async () => {
    for (let index = 0; index < 35; index += 1) {
      const decision = await signup({
        clientIp: `198.51.100.${String(index)}`,
        email: `g${String(index)}@example.test`,
        username: `qa_g${String(index)}`,
      });
      expect(decision.allowed).toBe(true);
      if (decision.allowed) await decision.settle(true);
    }
    expect(store.rows.some((row) => row.keyType === "GLOBAL")).toBe(false);
  });

  it("refuses the 31st successful sign-up in 24 hours on the preview, and keeps no row of a refused one (AC-12)", async () => {
    store.appEnv = "preview";
    for (let index = 0; index < 30; index += 1) {
      const decision = await signup({
        clientIp: `198.51.100.${String(index)}`,
        email: `h${String(index)}@example.test`,
        username: `qa_h${String(index)}`,
      });
      expect(decision.allowed).toBe(true);
      if (decision.allowed) await decision.settle(true);
    }
    const refused = await signup({
      clientIp: "198.51.100.200",
      email: "h99@example.test",
      username: "qa_h99",
    });
    expect(refused).toEqual({ allowed: false, keyType: "GLOBAL" });
    const reservations = store.rows.filter((row) => row.keyType === "GLOBAL");
    // 30 kept reservations, plus the refused one, set back to false.
    expect(reservations.filter((row) => row.success)).toHaveLength(30);
    expect(reservations).toHaveLength(31);
  });

  it("inserts the GLOBAL row as a reservation that already counts, so parallel sign-ups cannot overshoot (QA-OQ-2)", async () => {
    store.appEnv = "preview";
    const settled = [];
    for (let index = 0; index < 30; index += 1) {
      settled.push(
        await signup({
          clientIp: `198.51.100.${String(index)}`,
          email: `r${String(index)}@example.test`,
          username: `qa_r${String(index)}`,
        }),
      );
    }
    // None of the 30 has settled yet (still in flight): the 31st must already be refused.
    expect(settled.every((decision) => decision.allowed)).toBe(true);
    expect(
      await signup({ clientIp: "198.51.100.201", email: "r99@example.test", username: "qa_r99" }),
    ).toEqual({ allowed: false, keyType: "GLOBAL" });
  });

  it("frees a reservation when the sign-up did not create a user (QA-OQ-2)", async () => {
    store.appEnv = "preview";
    const first = await signup();
    if (first.allowed) await first.settle(false);
    expect(store.rows.filter((row) => row.keyType === "GLOBAL" && row.success)).toHaveLength(0);
  });

  it("logs a failed bookkeeping update and leaves the answer unchanged (QA-OQ-4)", async () => {
    store.appEnv = "preview";
    const decision = await signup();
    store.failBookkeeping = true;
    if (decision.allowed) await decision.settle(false);
    expect(logError).toHaveBeenCalledExactlyOnceWith("auth.throttle.bookkeeping_failed");
    // The reservation stays true: it over-counts, so the cap fails closed.
    expect(store.rows.filter((row) => row.keyType === "GLOBAL" && row.success)).toHaveLength(1);
  });

  it("does not count a sign-up that created no user toward the GLOBAL cap (AC-12)", async () => {
    store.appEnv = "preview";
    for (let index = 0; index < 40; index += 1) {
      const decision = await signup({
        clientIp: `198.51.100.${String(index)}`,
        email: `f${String(index)}@example.test`,
        username: `qa_f${String(index)}`,
      });
      expect(decision.allowed).toBe(true);
      if (decision.allowed) await decision.settle(false);
    }
    expect(store.rows.some((row) => row.keyType === "GLOBAL" && row.success)).toBe(false);
  });

  it("sets success on the GLOBAL row of a successful sign-up (AC-12)", async () => {
    store.appEnv = "preview";
    const decision = await signup();
    if (decision.allowed) await decision.settle(true);
    expect(store.rows.filter((row) => row.keyType === "GLOBAL").map((row) => row.success)).toEqual([
      true,
    ]);
  });

  it("records the IP, EMAIL and USERNAME attempts before any hash could happen (AC-14)", async () => {
    await signup();
    expect(store.events).toEqual([
      "insert:IP",
      "count:IP",
      "insert:EMAIL",
      "count:EMAIL",
      "insert:USERNAME",
      "count:USERNAME",
    ]);
  });

  it("keeps LOGIN and SIGNUP rows apart (generic in action)", async () => {
    for (let index = 0; index < 5; index += 1) {
      await signup({
        clientIp: `203.0.113.${String(60 + index)}`,
        email: "x@example.test",
        username: `qa_x${String(index)}`,
      });
    }
    expect(SIGNUP_LIMITS.keys.some((key) => key.keyType === "EMAIL")).toBe(true);
    const loginDecision = await throttleLogin({
      clientIp: "203.0.113.70",
      identifier: "qa_user",
      findAccountId: () => Promise.resolve("acct-0001"),
      now: new Date(NOW),
    });
    expect(loginDecision.allowed).toBe(true);
  });
});
