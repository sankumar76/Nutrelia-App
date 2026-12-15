import { beforeEach, describe, expect, it, vi } from "vitest";
import { SIGNUP_LIMITS } from "@/config/rate-limits";
import { TEST_RATE_LIMIT_SECRET } from "../../../tests/support/auth-secret";
import { accountKey, hashKey, ipKey } from "./keys";
import { logError } from "@/server/log/log-event";
import { ThrottleUnavailableError, throttleLogin, throttleSignup } from "./throttle";

// The throttle against an in-memory stand-in for the repository: the rules (insert-then-count,
// the key order, the window, the fixed refusal) are unit-tested here; the real table is covered by
// the integration tests (tests/integration/rate-limit.test.ts).

interface Row {
  id: number;
  action: string;
  keyType: string;
  keyHash: string;
  success: boolean;
  attemptedAt: Date;
}

const state = vi.hoisted(() => ({
  rows: [] as Row[],
  nextId: 1,
  events: [] as string[],
  failInsert: false,
  failBookkeeping: false,
  clock: 0,
  appEnv: "ci" as "ci" | "local" | "preview",
}));

vi.mock("@/server/config/env", () => ({
  getEnv: () => ({ APP_ENV: state.appEnv, RATE_LIMIT_HMAC_SECRET: TEST_RATE_LIMIT_SECRET }),
}));
vi.mock("@/server/log/log-event", () => ({
  logError: vi.fn(),
  logInfo: vi.fn(),
  logWarn: vi.fn(),
}));
vi.mock("@/server/repositories/auth-attempt-repository", () => ({
  insertAttempt: (key: { action: string; keyType: string; keyHash: string }, success = false) => {
    if (state.failInsert) return Promise.reject(new Error("table missing"));
    const row = { ...key, id: state.nextId++, success, attemptedAt: new Date(state.clock) };
    state.rows.push(row);
    state.events.push(`insert:${key.keyType}`);
    return Promise.resolve(row.id);
  },
  countAttempts: (
    key: { action: string; keyType: string; keyHash: string },
    since: Date,
    counts: "failures" | "all" | "successes",
  ) => {
    state.events.push(`count:${key.keyType}`);
    return Promise.resolve(
      state.rows.filter(
        (row) =>
          row.action === key.action &&
          row.keyType === key.keyType &&
          row.keyHash === key.keyHash &&
          row.attemptedAt > since &&
          (counts === "all" || (counts === "successes") === row.success),
      ).length,
    );
  },
  markAttemptsSucceeded: (ids: number[]) => {
    for (const row of state.rows) if (ids.includes(row.id)) row.success = true;
    return Promise.resolve();
  },
  markAttemptsFailed: (ids: number[]) => {
    if (state.failBookkeeping) return Promise.reject(new Error("update failed"));
    for (const row of state.rows) if (ids.includes(row.id)) row.success = false;
    return Promise.resolve();
  },
  deleteAttemptsBefore: (cutoff: Date) => {
    const before = state.rows.length;
    state.rows = state.rows.filter((row) => row.attemptedAt >= cutoff);
    return Promise.resolve(before - state.rows.length);
  },
}));

const NOW = new Date("2026-12-15T12:00:00.000Z").getTime();
const MINUTE = 60_000;
const IP_A = "203.0.113.10";
const IP_B = "203.0.113.11";

const ACCOUNT_ID = "acct-0001";
const findAccount = (): Promise<string | undefined> => Promise.resolve(ACCOUNT_ID);
const findNobody = (): Promise<string | undefined> => Promise.resolve(undefined);

function login(over: Partial<Parameters<typeof throttleLogin>[0]> = {}) {
  return throttleLogin({
    clientIp: IP_A,
    identifier: "qa_user",
    findAccountId: findAccount,
    now: new Date(NOW),
    ...over,
  });
}

function signup(over: Partial<Parameters<typeof throttleSignup>[0]> = {}) {
  return throttleSignup({
    clientIp: IP_A,
    email: "a@example.test",
    username: "qa_a",
    now: new Date(NOW),
    ...over,
  });
}

/** Makes `count` failed log-in attempts and settles each as a failure. */
async function failLogins(count: number, over: Partial<Parameters<typeof throttleLogin>[0]> = {}) {
  for (let index = 0; index < count; index += 1) {
    const decision = await login(over);
    if (decision.allowed) await decision.settle(false);
  }
}

beforeEach(() => {
  state.rows = [];
  state.nextId = 1;
  state.events = [];
  state.failInsert = false;
  state.failBookkeeping = false;
  state.clock = NOW;
  state.appEnv = "ci";
});

describe("throttleLogin (NUT-97 AC-1 to AC-8)", () => {
  it("allows five failures and refuses the sixth, per account (AC-1)", async () => {
    await failLogins(5);
    const sixth = await login({ clientIp: IP_B });
    expect(sixth).toEqual({ allowed: false, keyType: "ACCOUNT" });
  });

  it("refuses the sixth attempt from one IP against any mix of identifiers (AC-2)", async () => {
    for (const [index, identifier] of ["a", "b", "c", "d", "e"].entries()) {
      const decision = await login({
        identifier,
        findAccountId: () => Promise.resolve(`acct-${String(index)}`),
      });
      if (decision.allowed) await decision.settle(false);
    }
    const sixth = await login({ identifier: "f", findAccountId: () => Promise.resolve("acct-9") });
    expect(sixth).toEqual({ allowed: false, keyType: "IP" });
  });

  it("uses one ACCOUNT key per account, whatever was typed (AC-3)", async () => {
    await failLogins(2, { identifier: "qa_user" });
    await failLogins(1, { identifier: "QA_USER", clientIp: IP_B });
    await failLogins(2, { identifier: "qa@example.test", clientIp: "203.0.113.12" });
    const accountRows = new Set(
      state.rows.filter((row) => row.keyType === "ACCOUNT").map((row) => row.keyHash),
    );
    expect(accountRows.size).toBe(1);
    expect(accountRows.has(hashKey(TEST_RATE_LIMIT_SECRET, accountKey(ACCOUNT_ID)))).toBe(true);
    expect(await login({ clientIp: "203.0.113.13" })).toEqual({
      allowed: false,
      keyType: "ACCOUNT",
    });
  });

  it("refuses an unknown identifier on its normalised key with the same decision shape (AC-4)", async () => {
    await failLogins(5, { findAccountId: findNobody, identifier: "Qa_Ghost", clientIp: undefined });
    const sixth = await login({
      findAccountId: findNobody,
      identifier: " qa_ghost ",
      clientIp: undefined,
    });
    expect(sixth).toEqual({ allowed: false, keyType: "ACCOUNT" });
  });

  it("does not let an unknown identifier equal to an account id count against that account (AC-3)", async () => {
    await failLogins(5, { findAccountId: findNobody, identifier: ACCOUNT_ID, clientIp: undefined });
    const real = await login({ clientIp: IP_B });
    expect(real.allowed).toBe(true);
  });

  it("records the IP attempt, reads the account, then records the account attempt, before deciding (AC-5)", async () => {
    const calls: string[] = [];
    await login({
      findAccountId: () => {
        calls.push(`read after ${state.events.join(",")}`);
        return findAccount();
      },
    });
    expect(calls).toEqual(["read after insert:IP,count:IP"]);
    expect(state.events).toEqual(["insert:IP", "count:IP", "insert:ACCOUNT", "count:ACCOUNT"]);
  });

  it("takes all three steps even when the IP is already over its limit (architecture: one timing class)", async () => {
    await failLogins(5, { identifier: "x" });
    state.events = [];
    const refused = await login({
      identifier: "y",
      findAccountId: () => Promise.resolve("acct-2"),
    });
    expect(refused.allowed).toBe(false);
    expect(state.events).toEqual(["insert:IP", "count:IP", "insert:ACCOUNT", "count:ACCOUNT"]);
  });

  it("does not count a success, and a success clears nothing (assumption QA-OQ-1)", async () => {
    await failLogins(4);
    const fifth = await login();
    expect(fifth.allowed).toBe(true);
    if (fifth.allowed) await fifth.settle(true);
    for (let index = 0; index < 4; index += 1) {
      const next = await login({ clientIp: `203.0.113.${String(100 + index)}` });
      expect(next.allowed).toBe(index === 0);
      if (next.allowed) await next.settle(false);
    }
  });

  it("lets login work again once the window has slid past 15 minutes (AC-6)", async () => {
    await failLogins(5);
    const later = new Date(NOW + 15 * MINUTE + 1);
    expect((await login({ now: later })).allowed).toBe(true);
    const insideStill = new Date(NOW + 14 * MINUTE);
    expect((await login({ now: insideStill })).allowed).toBe(false);
  });

  it("leaves another account from another IP unaffected (AC-7)", async () => {
    await failLogins(5);
    const other = await login({
      clientIp: IP_B,
      identifier: "qa_other",
      findAccountId: () => Promise.resolve("acct-other"),
    });
    expect(other.allowed).toBe(true);
  });

  it("writes no IP row and has no IP key without an address on local and ci (AC-13)", async () => {
    await failLogins(6, { clientIp: undefined, findAccountId: () => Promise.resolve("acct-n") });
    expect(state.rows.some((row) => row.keyType === "IP")).toBe(false);
    state.appEnv = "local";
    const decision = await login({
      clientIp: undefined,
      findAccountId: () => Promise.resolve("acct-m"),
    });
    expect(decision.allowed).toBe(true);
  });

  it("falls into one shared IP key without an address on the preview (AC-13)", async () => {
    state.appEnv = "preview";
    for (let index = 0; index < 5; index += 1) {
      const decision = await login({
        clientIp: undefined,
        findAccountId: () => Promise.resolve(`acct-p${String(index)}`),
      });
      if (decision.allowed) await decision.settle(false);
    }
    const sixth = await login({
      clientIp: undefined,
      findAccountId: () => Promise.resolve("acct-p9"),
    });
    expect(sixth).toEqual({ allowed: false, keyType: "IP" });
  });

  it("sets success on the rows of this attempt only, by id (AC-5)", async () => {
    const first = await login();
    const second = await login();
    if (first.allowed) await first.settle(true);
    expect(state.rows.filter((row) => row.success).map((row) => row.id)).toEqual([1, 2]);
    if (second.allowed) await second.settle(false);
    expect(state.rows.filter((row) => row.success)).toHaveLength(2);
  });

  it("stores only HMAC digests: no IP, identifier or account id appears in a row (AC-17)", async () => {
    await failLogins(1);
    const text = JSON.stringify(state.rows);
    for (const secret of [IP_A, "qa_user", ACCOUNT_ID]) expect(text).not.toContain(secret);
    expect(state.rows.map((row) => row.keyHash)).toContain(
      hashKey(TEST_RATE_LIMIT_SECRET, ipKey(IP_A)),
    );
  });

  it("fails closed when the table cannot be written: one typed error, one log line (QA-OQ-4)", async () => {
    state.failInsert = true;
    await expect(login()).rejects.toBeInstanceOf(ThrottleUnavailableError);
    expect(logError).toHaveBeenCalledWith("auth.throttle.failed", { reason: "store_unavailable" });
  });

  it("fails closed when the account read throws (QA-OQ-4)", async () => {
    await expect(
      login({ findAccountId: () => Promise.reject(new Error("connection lost")) }),
    ).rejects.toBeInstanceOf(ThrottleUnavailableError);
  });

  it("fails closed for sign-up too (QA-OQ-4)", async () => {
    state.failInsert = true;
    await expect(signup()).rejects.toBeInstanceOf(ThrottleUnavailableError);
  });

  it("purges rows older than 24 hours on write (AC-17)", async () => {
    await failLogins(1);
    const later = new Date(NOW + 24 * 60 * MINUTE + 1);
    state.clock = later.getTime();
    await login({ now: later, clientIp: IP_B });
    expect(
      state.rows.every((row) => row.attemptedAt.getTime() >= later.getTime() - 24 * 60 * MINUTE),
    ).toBe(true);
  });
});

describe("throttleSignup (NUT-97 AC-9 to AC-16)", () => {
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
    expect(state.rows.some((row) => row.keyType === "GLOBAL")).toBe(false);
  });

  it("refuses the 31st successful sign-up in 24 hours on the preview, and keeps no row of a refused one (AC-12)", async () => {
    state.appEnv = "preview";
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
    const reservations = state.rows.filter((row) => row.keyType === "GLOBAL");
    // 30 kept reservations, plus the refused one, set back to false.
    expect(reservations.filter((row) => row.success)).toHaveLength(30);
    expect(reservations).toHaveLength(31);
  });

  it("inserts the GLOBAL row as a reservation that already counts, so parallel sign-ups cannot overshoot (QA-OQ-2)", async () => {
    state.appEnv = "preview";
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
    state.appEnv = "preview";
    const first = await signup();
    if (first.allowed) await first.settle(false);
    expect(state.rows.filter((row) => row.keyType === "GLOBAL" && row.success)).toHaveLength(0);
  });

  it("logs a failed bookkeeping update and leaves the answer unchanged (QA-OQ-4)", async () => {
    state.appEnv = "preview";
    const decision = await signup();
    state.failBookkeeping = true;
    if (decision.allowed) await decision.settle(false);
    expect(logError).toHaveBeenCalledWith("auth.throttle.bookkeeping_failed", {
      reason: "settle_failed",
    });
    // The reservation stays true: it over-counts, so the cap fails closed.
    expect(state.rows.filter((row) => row.keyType === "GLOBAL" && row.success)).toHaveLength(1);
  });

  it("does not count a sign-up that created no user toward the GLOBAL cap (AC-12)", async () => {
    state.appEnv = "preview";
    for (let index = 0; index < 40; index += 1) {
      const decision = await signup({
        clientIp: `198.51.100.${String(index)}`,
        email: `f${String(index)}@example.test`,
        username: `qa_f${String(index)}`,
      });
      expect(decision.allowed).toBe(true);
      if (decision.allowed) await decision.settle(false);
    }
    expect(state.rows.some((row) => row.keyType === "GLOBAL" && row.success)).toBe(false);
  });

  it("sets success on the GLOBAL row of a successful sign-up (AC-12)", async () => {
    state.appEnv = "preview";
    const decision = await signup();
    if (decision.allowed) await decision.settle(true);
    expect(state.rows.filter((row) => row.keyType === "GLOBAL").map((row) => row.success)).toEqual([
      true,
    ]);
  });

  it("records the IP, EMAIL and USERNAME attempts before any hash could happen (AC-14)", async () => {
    await signup();
    expect(state.events).toEqual([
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
    expect((await login({ clientIp: "203.0.113.70" })).allowed).toBe(true);
  });
});
