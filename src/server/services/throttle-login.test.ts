import { beforeEach, describe, expect, it, vi } from "vitest";
import { APP_ENVS, isHostedEnv, type AppEnv } from "@/server/config/env-schema";
import { logError } from "@/server/log/log-event";
import { accountKey, hashKey, ipKey } from "@/server/rate-limit/keys";
import { resetStore, store } from "../../../tests/support/auth-attempt-store";
import { TEST_RATE_LIMIT_SECRET } from "../../../tests/support/auth-secret";
import { ThrottleUnavailableError, throttleLogin } from "./throttle";

// The log-in throttle against an in-memory stand-in for the repository (tests/support/auth-attempt-store.ts):
// the rules (insert-then-count, the key order, the window, the fixed refusal) are unit-tested here;
// the real table is covered by the integration tests (tests/integration/rate-limit.test.ts).
// The sign-up throttle is in throttle-signup.test.ts.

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
const IP_B = "203.0.113.11";

beforeEach(() => {
  resetStore(NOW);
});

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

/** Makes `count` failed log-in attempts and settles each as a failure. */
async function failLogins(count: number, over: Partial<Parameters<typeof throttleLogin>[0]> = {}) {
  for (let index = 0; index < count; index += 1) {
    const decision = await login(over);
    if (decision.allowed) await decision.settle(false);
  }
}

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
      store.rows.filter((row) => row.keyType === "ACCOUNT").map((row) => row.keyHash),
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
        calls.push(`read after ${store.events.join(",")}`);
        return findAccount();
      },
    });
    expect(calls).toEqual(["read after insert:IP,count:IP"]);
    expect(store.events).toEqual(["insert:IP", "count:IP", "insert:ACCOUNT", "count:ACCOUNT"]);
  });

  it("takes all three steps even when the IP is already over its limit (architecture: one timing class)", async () => {
    await failLogins(5, { identifier: "x" });
    store.events = [];
    const refused = await login({
      identifier: "y",
      findAccountId: () => Promise.resolve("acct-2"),
    });
    expect(refused.allowed).toBe(false);
    expect(store.events).toEqual(["insert:IP", "count:IP", "insert:ACCOUNT", "count:ACCOUNT"]);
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
    expect(store.rows.some((row) => row.keyType === "IP")).toBe(false);
    store.appEnv = "local";
    const decision = await login({
      clientIp: undefined,
      findAccountId: () => Promise.resolve("acct-m"),
    });
    expect(decision.allowed).toBe(true);
  });

  it("gives every hosted environment the shared IP key and the loopback rule, and only local and ci the relaxed ones (QLT-04, SEC-01)", async () => {
    for (const appEnv of APP_ENVS) {
      store.rows = [];
      store.appEnv = appEnv;
      await login({ clientIp: undefined, findAccountId: () => Promise.resolve("acct-env") });
      const hasIpRow = store.rows.some((row) => row.keyType === "IP");
      expect([appEnv, hasIpRow]).toEqual([appEnv, isHostedEnv(appEnv)]);
    }
    expect(APP_ENVS.filter((appEnv) => !isHostedEnv(appEnv))).toEqual(["local", "ci"]);
    // Fails closed (SEC-09): a value outside the map is treated as hosted, never as relaxed.
    expect(isHostedEnv("staging" as AppEnv)).toBe(true);
  });

  it("falls into one shared IP key without an address on the preview (AC-13)", async () => {
    store.appEnv = "preview";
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
    expect(store.rows.filter((row) => row.success).map((row) => row.id)).toEqual([1, 2]);
    if (second.allowed) await second.settle(false);
    expect(store.rows.filter((row) => row.success)).toHaveLength(2);
  });

  it("stores only HMAC digests: no IP, identifier or account id appears in a row (AC-17)", async () => {
    await failLogins(1);
    const text = JSON.stringify(store.rows);
    for (const secret of [IP_A, "qa_user", ACCOUNT_ID]) expect(text).not.toContain(secret);
    expect(store.rows.map((row) => row.keyHash)).toContain(
      hashKey(TEST_RATE_LIMIT_SECRET, ipKey(IP_A)),
    );
  });

  it("fails closed when the table cannot be written: one typed error, one log line (QA-OQ-4)", async () => {
    store.failInsert = true;
    await expect(login()).rejects.toBeInstanceOf(ThrottleUnavailableError);
    expect(logError).toHaveBeenCalledExactlyOnceWith("auth.throttle.failed", {
      key_type: "IP",
    });
  });

  it("names the ACCOUNT step, not the IP step before it, when the account read throws (QLT-02, SEC-03)", async () => {
    await expect(
      login({ findAccountId: () => Promise.reject(new Error("connection lost")) }),
    ).rejects.toBeInstanceOf(ThrottleUnavailableError);
    expect(logError).toHaveBeenCalledExactlyOnceWith("auth.throttle.failed", {
      key_type: "ACCOUNT",
    });
  });

  it("logs a JavaScript fault in our own code as auth.throttle.fault, with the key type and no message (STD-04)", async () => {
    await expect(
      login({ findAccountId: () => Promise.reject(new RangeError("secret-detail-203.0.113.9")) }),
    ).rejects.toBeInstanceOf(ThrottleUnavailableError);
    expect(logError).toHaveBeenCalledExactlyOnceWith("auth.throttle.fault", {
      key_type: "ACCOUNT",
    });
  });

  it("reads at most limit + 1 rows of a key, and decides the same at the boundary (PRF-02)", async () => {
    await failLogins(5);
    expect(new Set(store.caps)).toEqual(new Set([6]));
    // 200 rows already on the key: the count is capped at 6, and the answer is still "refused".
    const keyHash = hashKey(TEST_RATE_LIMIT_SECRET, accountKey(ACCOUNT_ID));
    for (let index = 0; index < 200; index += 1) {
      store.rows.push({
        id: 1_000 + index,
        action: "LOGIN",
        keyType: "ACCOUNT",
        keyHash,
        success: false,
        attemptedAt: new Date(NOW),
      });
    }
    store.caps = [];
    expect(await login({ clientIp: IP_B })).toEqual({ allowed: false, keyType: "ACCOUNT" });
    expect(store.caps).toEqual([6, 6]);
  });

  it("purges rows older than 24 hours on write (AC-17)", async () => {
    await failLogins(1);
    const later = new Date(NOW + 24 * 60 * MINUTE + 1);
    store.clock = later.getTime();
    await login({ now: later, clientIp: IP_B });
    expect(
      store.rows.every((row) => row.attemptedAt.getTime() >= later.getTime() - 24 * 60 * MINUTE),
    ).toBe(true);
  });
});
