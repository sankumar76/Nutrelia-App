import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type * as ArgonModule from "../../src/server/auth/argon2";
import messages from "../../src/messages/en.json";
import { TEST_RATE_LIMIT_SECRET } from "../support/auth-secret";
import { captureLogs, type Capture } from "../support/qa-logs";
import { qaArgonModule } from "../support/qa-argon";
import {
  intlServerModule,
  nextHeadersModule,
  nextNavigationModule,
  nextState,
  PASSWORD,
  startQaApp,
  WRONG,
  type Called,
  type QaApp,
} from "../support/qa-app";
import { metric } from "../support/qa-metrics";
import { oracleKeyHash } from "../support/rate-limit-oracle";
import {
  clearRecording,
  eventCount,
  holdArgon,
  startSqlRecorder,
  statements,
  stopSqlRecorder,
  until,
  type RecordedStatement,
} from "../support/sql-recorder";

// QA integration, NUT-97 cross-cutting checks: X-01 (a)-(d), (f), (g) concurrency (barrier-started
// Promise.all, invariants rather than interleavings), X-04 failure policy (fail closed for the throttle,
// bookkeeping never changes an outcome), AC17-07, X-08 figures. docs/07-qa/NUT-97-test-cases.md v0.2.
// Faults are injected one level below Prisma (the pg client), so the real services and SQL run.

vi.mock("next/headers", () => nextHeadersModule());
vi.mock("next/headers.js", () => nextHeadersModule());
vi.mock("next/navigation", () => nextNavigationModule());
vi.mock("next-intl/server", () => intlServerModule());
vi.mock("../../src/server/auth/argon2", async (importOriginal) => {
  const actual = await importOriginal<typeof ArgonModule>();
  return { ...actual, ...qaArgonModule(actual) };
});

const LOCKED = {
  ok: false,
  error: { code: "RATE_LIMITED", message: messages.Auth.login.errors.rateLimited, retryAfter: 900 },
} as const;
const MARKER = "ECONNREFUSED 203.0.113.99:5432";
const ACCS = Array.from(
  { length: 8 },
  (_unused, index) => `qa97_par${String(index + 1).padStart(2, "0")}`,
);

let app: QaApp;
let logs: Capture;
let testCounter = 0;
let currentTag = "c00";
const pad = (n: number): string => String(n).padStart(2, "0");
const person = (n: number): { username: string; email: string; password: string } => ({
  username: `qa97_${currentTag}_${pad(n)}`,
  email: `qa97.${currentTag}.${pad(n)}@example.test`,
  password: PASSWORD,
});
const kind = (called: Called): string => {
  if ("redirect" in called) return "ok";
  switch (called.error.code) {
    case "UNAUTHENTICATED":
      return "bad";
    case "RATE_LIMITED":
      return "lim";
    case "CONFLICT":
      return "conflict";
    case "VALIDATION":
      return "validation";
    default:
      return called.error.code;
  }
};
const argonOps = (): number => eventCount("argon2.hash") + eventCount("argon2.verify");
const rows = () => app.db.authAttempt.findMany({ orderBy: { id: "asc" } });

/** Fails the n-th statement (1-based) of one kind on one table; counts from when the recorder started. */
function failNth(
  kind: RecordedStatement["kind"],
  table: string,
  nth: number,
): (statement: RecordedStatement) => Error | undefined {
  let seen = 0;
  return (statement) => {
    if (statement.kind !== kind || statement.table !== table) return undefined;
    seen += 1;
    return seen === nth ? new Error(MARKER) : undefined;
  };
}

beforeAll(async () => {
  app = await startQaApp();
  await app.createAccount("qa97_alice", "qa97.alice@example.test");
  await app.createAccount("qa97_bob", "qa97.bob@example.test");
  for (const name of ACCS) await app.createAccount(name, `${name}@example.test`);
});
afterAll(async () => {
  stopSqlRecorder();
  await app.stop();
});
beforeEach(async () => {
  startSqlRecorder(); // first: it clears any fault left by the previous test, so the clean-up below cannot fail
  testCounter += 1;
  currentTag = `c${pad(testCounter)}`;
  await app.db.authAttempt.deleteMany();
  await app.db.authSession.deleteMany();
  nextState().jar.clear();
  logs = captureLogs();
  clearRecording();
});
afterEach(() => {
  logs.restore();
});

describe("X-01 concurrency: over-count is allowed, under-count never", () => {
  it("(a)/(f) 20 parallel wrong-password log-ins on one account: at most 5 reach Argon2, the rest are refused, then a sequential attempt is refused; no lost insert", async () => {
    for (let round = 0; round < 5; round += 1) {
      await app.db.authAttempt.deleteMany();
      clearRecording();
      const results = await Promise.all(
        Array.from({ length: 20 }, () => app.login("qa97_alice", WRONG)),
      );
      expect(results.filter((result) => kind(result) === "bad").length).toBeLessThanOrEqual(5);
      expect(results.filter((result) => kind(result) === "lim").length).toBeGreaterThanOrEqual(15);
      expect(argonOps()).toBeLessThanOrEqual(5);
      expect(kind(await app.login("qa97_alice", PASSWORD))).toBe("lim");
      expect(await app.db.authAttempt.count()).toBe(21); // one ACCOUNT row per request, none lost, none doubled
    }
  });

  it("(b) 8 parallel attempts from one IP over 8 accounts: at most 5 verified", async () => {
    const results = await Promise.all(ACCS.map((name) => app.login(name, WRONG, "198.51.100.30")));
    expect(results.filter((result) => kind(result) === "bad").length).toBeLessThanOrEqual(5);
    expect(argonOps()).toBeLessThanOrEqual(5);
    expect(await app.db.authAttempt.count({ where: { keyType: "IP" } })).toBe(8);
  });

  it("(c) 15 parallel valid sign-ups from one IP: at most 10 users and 10 hashes, the rest refused with 0 Argon2", async () => {
    const results = await Promise.all(
      Array.from({ length: 15 }, (_unused, index) =>
        app.register(person(index + 1), "198.51.100.31"),
      ),
    );
    expect(results.filter((result) => kind(result) === "ok").length).toBeLessThanOrEqual(10);
    expect(eventCount("argon2.hash")).toBeLessThanOrEqual(10);
    expect(
      results.filter((result) => kind(result) !== "ok").every((result) => kind(result) === "lim"),
    ).toBe(true);
    expect(
      await app.db.appUser.count({ where: { username: { startsWith: `qa97_${currentTag}_` } } }),
    ).toBeLessThanOrEqual(10);
  });

  it("(d) 8 parallel sign-ups for one e-mail and for one User ID: at most 5 processed each", async () => {
    const byEmail = await Promise.all(
      Array.from({ length: 8 }, (_unused, index) =>
        app.register(
          { username: person(index + 1).username, email: person(0).email, password: PASSWORD },
          `198.51.100.${String(40 + index)}`,
        ),
      ),
    );
    expect(byEmail.filter((result) => kind(result) !== "lim").length).toBeLessThanOrEqual(5);
    await app.db.authAttempt.deleteMany();
    const byName = await Promise.all(
      Array.from({ length: 8 }, (_unused, index) =>
        app.register(
          { username: person(20).username, email: person(30 + index).email, password: PASSWORD },
          `198.51.100.${String(60 + index)}`,
        ),
      ),
    );
    expect(byName.filter((result) => kind(result) !== "lim").length).toBeLessThanOrEqual(5);
  });

  it("(g)/AC1-13 (b) in-flight rows count: five held verifications, the sixth is refused with 0 Argon2; after release the lock stands", async () => {
    const gate = holdArgon();
    const held: Promise<Called>[] = [];
    for (let index = 0; index < 5; index += 1) {
      held.push(app.login("qa97_alice", WRONG));
      await until(() => gate.entered() >= index + 1);
    }
    clearRecording();
    expect(await app.login("qa97_alice", PASSWORD)).toEqual(LOCKED);
    expect(argonOps()).toBe(0);
    gate.release();
    expect((await Promise.all(held)).map(kind)).toEqual(["bad", "bad", "bad", "bad", "bad"]);
    // The five failures completed and still count: the account stays locked until they slide out.
    expect(kind(await app.login("qa97_alice", PASSWORD))).toBe("lim");
    expect((await rows()).filter((row) => row.success)).toEqual([]);
  });
});

describe("X-04 the throttle fails closed", () => {
  const LOGIN_POINTS: [string, RecordedStatement["kind"], string, number][] = [
    ["IP insert", "INSERT", "auth_attempt", 1],
    ["IP count", "SELECT", "auth_attempt", 1],
    ["account read", "SELECT", "app_user", 1],
    ["ACCOUNT insert", "INSERT", "auth_attempt", 2],
    ["ACCOUNT count", "SELECT", "auth_attempt", 2],
  ];
  it.each(LOGIN_POINTS)(
    "log-in, failure at the %s: generic INTERNAL, 0 Argon2, no session, one auth.throttle.failed, no leaked text; the next request is decided normally",
    async (_name, statementKind, table, nth) => {
      startSqlRecorder(failNth(statementKind, table, nth));
      clearRecording();
      logs.clear();
      const answer = await app.login("qa97_alice", PASSWORD, "198.51.100.90");
      expect(answer).toEqual({
        ok: false,
        error: { code: "INTERNAL", message: messages.Auth.login.errors.internal },
      });
      expect(argonOps()).toBe(0);
      expect(await app.db.authSession.count()).toBe(0);
      expect(logs.eventsNamed("auth.throttle.failed")).toHaveLength(1);
      expect(logs.eventsNamed("auth.login.throttled")).toHaveLength(0);
      expect(
        Object.keys(logs.eventsNamed("auth.throttle.failed")[0] ?? {}).every((key) =>
          ["level", "event", "key_type"].includes(key),
        ),
      ).toBe(true);
      expect(JSON.stringify(answer) + logs.raw.join("\n")).not.toContain(MARKER);
      startSqlRecorder();
      await app.db.authAttempt.deleteMany();
      expect(kind(await app.login("qa97_alice", PASSWORD, "198.51.100.91"))).toBe("ok");
    },
  );

  const SIGNUP_POINTS: [string, RecordedStatement["kind"], string, number][] = [
    ["IP insert", "INSERT", "auth_attempt", 1],
    ["IP count", "SELECT", "auth_attempt", 1],
    ["EMAIL insert", "INSERT", "auth_attempt", 2],
    ["EMAIL count", "SELECT", "auth_attempt", 2],
    ["USERNAME insert", "INSERT", "auth_attempt", 3],
    ["USERNAME count", "SELECT", "auth_attempt", 3],
  ];
  it.each(SIGNUP_POINTS)(
    "sign-up, failure at the %s: generic INTERNAL, 0 Argon2, no user, no e-mail, one auth.throttle.failed; the next request is decided normally",
    async (_name, statementKind, table, nth) => {
      startSqlRecorder(failNth(statementKind, table, nth));
      clearRecording();
      logs.clear();
      const users = await app.db.appUser.count();
      const outbox = await app.db.emailOutbox.count();
      const answer = await app.register(person(1), "198.51.100.92");
      expect(answer).toEqual({
        ok: false,
        error: { code: "INTERNAL", message: messages.Auth.register.errors.internal },
      });
      expect(argonOps()).toBe(0);
      expect(await app.db.appUser.count()).toBe(users);
      expect(await app.db.emailOutbox.count()).toBe(outbox);
      expect(logs.eventsNamed("auth.throttle.failed")).toHaveLength(1);
      expect(logs.eventsNamed("auth.signup.throttled")).toHaveLength(0);
      expect(JSON.stringify(answer) + logs.raw.join("\n")).not.toContain(MARKER);
      startSqlRecorder();
      await app.db.authAttempt.deleteMany();
      expect(kind(await app.register(person(1), "198.51.100.93"))).toBe("ok");
    },
  );
});

describe("X-04 bookkeeping never changes a decided outcome", () => {
  it("AC17-07 (5) a failed purge: an allowed log-in is still verified, a refused one still refused; one bookkeeping event each; rows stay", async () => {
    startSqlRecorder((statement) =>
      statement.kind === "DELETE" && statement.table === "auth_attempt"
        ? new Error(MARKER)
        : undefined,
    );
    logs.clear();
    expect(kind(await app.login("qa97_alice", WRONG))).toBe("bad");
    expect(logs.eventsNamed("auth.throttle.bookkeeping_failed")).toHaveLength(1);
    for (let index = 0; index < 4; index += 1) await app.login("qa97_alice", WRONG);
    logs.clear();
    expect(await app.login("qa97_alice", PASSWORD)).toEqual(LOCKED);
    expect(logs.eventsNamed("auth.throttle.bookkeeping_failed")).toHaveLength(1);
    expect(logs.eventsNamed("auth.throttle.failed")).toHaveLength(0);
    expect(logs.raw.join("\n")).not.toContain(MARKER);
    expect(await app.db.authAttempt.count()).toBe(6);
  });

  it("AC17-07 (5) a failed purge on sign-up: the sign-up is still decided (created), one bookkeeping event", async () => {
    startSqlRecorder((statement) =>
      statement.kind === "DELETE" && statement.table === "auth_attempt"
        ? new Error(MARKER)
        : undefined,
    );
    logs.clear();
    expect(kind(await app.register(person(1), "198.51.100.94"))).toBe("ok");
    expect(logs.eventsNamed("auth.throttle.bookkeeping_failed")).toHaveLength(1);
    expect(logs.eventsNamed("auth.throttle.failed")).toHaveLength(0);
  });

  it("(6) a failed success update: a correct password still logs in and creates the session, a wrong one is still invalid; the rows stay not true and keep counting", async () => {
    startSqlRecorder((statement) =>
      statement.kind === "UPDATE" && statement.table === "auth_attempt"
        ? new Error(MARKER)
        : undefined,
    );
    logs.clear();
    expect(kind(await app.login("qa97_alice", PASSWORD, "198.51.100.95"))).toBe("ok");
    expect(await app.db.authSession.count()).toBe(1);
    expect(logs.eventsNamed("auth.throttle.bookkeeping_failed")).toHaveLength(1);
    expect((await rows()).every((row) => !row.success)).toBe(true);
    expect(kind(await app.login("qa97_alice", WRONG, "198.51.100.95"))).toBe("bad");
    // The unflagged success counts as a failure row: 1 (that success) + 1 wrong + 3 more = 5, then refused.
    for (let index = 0; index < 3; index += 1)
      await app.login("qa97_alice", WRONG, "198.51.100.95");
    expect(kind(await app.login("qa97_alice", PASSWORD, "198.51.100.95"))).toBe("lim");
    expect(logs.raw.join("\n")).not.toContain(MARKER);
  });
});

describe("X-08 figures for reviewer-performance (recorded, not asserted)", () => {
  it("statements per allowed log-in and per refusal", async () => {
    clearRecording();
    await app.login("qa97_alice", PASSWORD, "198.51.100.96");
    metric("X-08 statements per allowed correct log-in (with header)", statements().length);
    await app.db.authAttempt.deleteMany();
    for (let index = 0; index < 5; index += 1) await app.login("qa97_bob", WRONG);
    clearRecording();
    await app.login("qa97_bob", WRONG);
    metric("X-08 statements per refused log-in (ACCOUNT key only)", statements().length);
    expect(statements().length).toBeGreaterThan(0);
  });

  it("the count query uses the (action, key_type, key_hash, attempted_at) index at 50 000 rows", async () => {
    const chunk = 5_000;
    for (let start = 0; start < 50_000; start += chunk) {
      await app.db.authAttempt.createMany({
        data: Array.from({ length: chunk }, (_unused, index) => ({
          action: "LOGIN" as const,
          keyType: "ACCOUNT" as const,
          keyHash: `bulk-${String((start + index) % 2_000)}`,
          success: false,
          attemptedAt: new Date(Date.now() - (index % 800) * 1000),
        })),
      });
    }
    await app.db.$executeRawUnsafe("ANALYZE auth_attempt");
    const plan = await app.db.$queryRawUnsafe<{ "QUERY PLAN": string }[]>(
      `EXPLAIN SELECT count(*) FROM auth_attempt WHERE action = 'LOGIN' AND key_type = 'ACCOUNT' AND key_hash = 'bulk-7' AND attempted_at > now() - interval '15 minutes' AND success = false`,
    );
    const text = plan.map((line) => line["QUERY PLAN"]).join("\n");
    metric("X-08 plan at 50k rows", text.replaceAll("\n", " | "));
    expect(text).toContain("idx_auth_attempt_action_key_type_key_hash_attempted_at");
    expect(text).not.toMatch(/Seq Scan/);
  });

  it("table growth under a 1 000-request flood against one locked account (rows written by refused attempts)", async () => {
    for (let index = 0; index < 5; index += 1) await app.login("qa97_alice", WRONG);
    const before = await app.db.authAttempt.count();
    const started = performance.now();
    for (let index = 0; index < 1_000; index += 1) await app.login("qa97_alice", PASSWORD);
    metric(
      "X-08 flood of 1000 refused log-ins: rows added",
      (await app.db.authAttempt.count()) - before,
    );
    metric(
      "X-08 flood of 1000 refused log-ins: ms per request",
      Math.round((performance.now() - started) / 1_000),
    );
    expect(argonOps()).toBe(5);
  }, 180_000);

  it("PRF-02 evidence: one refusal when the key already has 20 000 rows in the window", async () => {
    const hash = oracleKeyHash(
      TEST_RATE_LIMIT_SECRET,
      "ACCOUNT",
      "account-id",
      await app.accountId("qa97_alice"),
    );
    await app.db.authAttempt.createMany({
      data: Array.from({ length: 20_000 }, () => ({
        action: "LOGIN" as const,
        keyType: "ACCOUNT" as const,
        keyHash: hash,
        success: false,
        attemptedAt: new Date(Date.now() - 60_000),
      })),
    });
    const started = performance.now();
    for (let index = 0; index < 5; index += 1)
      expect(kind(await app.login("qa97_alice", PASSWORD))).toBe("lim");
    metric(
      "PRF-02 ms per refusal with 20 000 counted rows",
      Math.round((performance.now() - started) / 5),
    );
  });
});

describe("AC4-05 wall clock, recorded", () => {
  it("medians of 20 runs: locked known vs locked unknown, allowed known-wrong vs unknown", async () => {
    const median = (values: number[]): number =>
      [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
    const time = async (identifier: string, password: string, ip: string): Promise<number> => {
      const started = performance.now();
      await app.login(identifier, password, ip);
      return performance.now() - started;
    };
    const run = async (identifier: string, password: string, tag: number): Promise<number> => {
      const samples: number[] = [];
      for (let index = 0; index < 20; index += 1) {
        await app.db.authAttempt.deleteMany();
        samples.push(await time(identifier, password, `198.51.100.${String(100 + tag)}`));
      }
      return median(samples);
    };
    const allowedKnown = await run("qa97_alice", WRONG, 1);
    const allowedUnknown = await run("qa97_ghost", WRONG, 2);
    metric(
      `AC4-05 median ms allowed known-wrong (${process.env["QA_REAL_ARGON"] === "1" ? "real Argon2id" : "stand-in"})`,
      allowedKnown.toFixed(1),
    );
    metric(
      `AC4-05 median ms allowed unknown (${process.env["QA_REAL_ARGON"] === "1" ? "real Argon2id" : "stand-in"})`,
      allowedUnknown.toFixed(1),
    );
    const lockedSamples = async (identifier: string, tag: number): Promise<number> => {
      await app.db.authAttempt.deleteMany();
      for (let index = 0; index < 5; index += 1)
        await app.login(identifier, WRONG, `198.51.100.${String(110 + tag)}`);
      const samples: number[] = [];
      for (let index = 0; index < 20; index += 1)
        samples.push(await time(identifier, PASSWORD, `198.51.100.${String(110 + tag)}`));
      return median(samples);
    };
    metric("AC4-05 median ms locked known", (await lockedSamples("qa97_alice", 1)).toFixed(1));
    metric("AC4-05 median ms locked unknown", (await lockedSamples("qa97_ghost", 2)).toFixed(1));
    expect(allowedKnown).toBeGreaterThan(0);
  }, 180_000);
});
