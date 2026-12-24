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
  type Called,
  type QaApp,
} from "../support/qa-app";
import { QA_OTHER_HMAC_SECRET } from "../support/qa-hmac-secret";
import { metric } from "../support/qa-metrics";
import { oracleKeyHash } from "../support/rate-limit-oracle";
import {
  clearRecording,
  eventCount,
  holdArgon,
  startSqlRecorder,
  statements,
  stopSqlRecorder,
  trace,
  until,
} from "../support/sql-recorder";

// QA acceptance + integration, NUT-97 hosted sign-up cap (`APP_ENV=preview`): AC-12 (GLOBAL reservation,
// release on every outcome, strict cap under parallel submits, fail closed), AC13-10 (shared IP key),
// X-01 (e), AC14-01 on the hosted path, AC15-07 (GLOBAL log event). docs/07-qa/NUT-97-test-cases.md v0.2.
// The REAL registerAction and Better Auth on a real PostgreSQL; Argon2 is a counting stand-in.

vi.mock("next/headers", () => nextHeadersModule());
vi.mock("next/headers.js", () => nextHeadersModule());
vi.mock("next/navigation", () => nextNavigationModule());
vi.mock("next-intl/server", () => intlServerModule());
vi.mock("../../src/server/auth/argon2", async (importOriginal) => {
  const actual = await importOriginal<typeof ArgonModule>();
  return { ...actual, ...qaArgonModule(actual) };
});

const REFUSED = {
  ok: false,
  error: {
    code: "RATE_LIMITED",
    message: messages.Auth.register.errors.rateLimited,
    retryAfter: 3600,
  },
} as const;
const GLOBAL_HASH = oracleKeyHash(TEST_RATE_LIMIT_SECRET, "GLOBAL", "global", "signup");
const MIN = 60;

let app: QaApp;
let logs: Capture;
let testCounter = 0;
let currentTag = "h00";
let addressCounter = 0;

const pad = (n: number): string => String(n).padStart(2, "0");
const person = (n: number): { username: string; email: string; password: string } => ({
  username: `qa97_${currentTag}_${pad(n)}`,
  email: `qa97.${currentTag}.${pad(n)}@example.test`,
  password: PASSWORD,
});
/** A fresh documentation address on every call, so no IP key trips by accident. */
const fresh = (): string => `198.51.100.${String((addressCounter += 1) % 250)}`;
const kind = (called: Called): string => {
  if ("redirect" in called || called.ok) return "ok";
  if (called.error.code === "RATE_LIMITED") return "lim";
  return called.error.code === "CONFLICT"
    ? "conflict"
    : called.error.code === "VALIDATION"
      ? "validation"
      : called.error.code;
};
const argonOps = (): number => eventCount("argon2.hash") + eventCount("argon2.verify");
const globalRows = () =>
  app.db.authAttempt.findMany({ where: { keyType: "GLOBAL" }, orderBy: { id: "asc" } });
const trueGlobal = (): Promise<number> =>
  app.db.authAttempt.count({ where: { keyType: "GLOBAL", success: true } });

/** Stand-ins for users the cap has already counted: GLOBAL rows with success true, `ageSeconds` old. */
async function seedGlobal(count: number, ageSeconds = 60, success = true): Promise<void> {
  await app.db.authAttempt.createMany({
    data: Array.from({ length: count }, () => ({
      action: "SIGNUP" as const,
      keyType: "GLOBAL" as const,
      keyHash: GLOBAL_HASH,
      success,
      attemptedAt: new Date(Date.now() - ageSeconds * 1000),
    })),
  });
}

beforeAll(async () => {
  app = await startQaApp({ appEnv: "preview" });
  await app.createAccount("qa97_taken", "qa97.taken@example.test");
  startSqlRecorder();
});
afterAll(async () => {
  stopSqlRecorder();
  await app.stop();
});
beforeEach(async () => {
  startSqlRecorder(); // first: it clears any fault left by the previous test, so the clean-up below cannot fail
  testCounter += 1;
  currentTag = `h${pad(testCounter)}`;
  await app.db.authAttempt.deleteMany();
  await app.db.authSession.deleteMany();
  nextState().jar.clear();
  logs = captureLogs();
  clearRecording();
});
afterEach(() => {
  logs.restore();
});

describe("AC-12 the daily cap", () => {
  it("AC12-01 / AC15-07 thirty sign-ups succeed in 24 h; the 31st is refused with retryAfter 3600 (not 86400), no user, no Argon2, one GLOBAL log event", async () => {
    for (let n = 1; n <= 30; n += 1)
      expect(kind(await app.register(person(n), fresh()))).toBe("ok");
    expect(await trueGlobal()).toBe(30);
    const usersBefore = await app.db.appUser.count();
    clearRecording();
    logs.clear();
    const thirtyFirst = await app.register(person(31), fresh());
    expect(thirtyFirst).toEqual(REFUSED);
    expect((thirtyFirst as { error: { retryAfter: number } }).error.retryAfter).toBe(3600);
    expect(argonOps()).toBe(0);
    expect(await app.db.appUser.count()).toBe(usersBefore);
    expect(logs.eventsNamed("auth.signup.throttled").map((event) => event.key_type)).toEqual([
      "GLOBAL",
    ]);
    expect(await trueGlobal()).toBe(30); // its own reservation was released
  });

  it("AC12-02 only created users hold the cap: failures after the reservation never consume it", async () => {
    await seedGlobal(29);
    const auth = app.getAuth();
    const outcomes: string[] = [];
    outcomes.push(
      kind(
        await app.register(
          { username: "qa97_taken", email: person(1).email, password: PASSWORD },
          fresh(),
        ),
      ),
    );
    outcomes.push(
      kind(
        await app.register(
          { username: "qa97_taken", email: person(2).email, password: PASSWORD },
          fresh(),
        ),
      ),
    );
    outcomes.push(
      kind(
        await app.register(
          { username: person(3).username, email: "qa97.taken@example.test", password: PASSWORD },
          fresh(),
        ),
      ),
    );
    outcomes.push(kind(await app.register({ ...person(4), password: "password1" }, fresh())));
    outcomes.push(kind(await app.register({ ...person(5), password: "password1" }, fresh())));
    for (let n = 6; n <= 7; n += 1) {
      const spy = vi.spyOn(auth.api, "signUpEmail").mockRejectedValueOnce(new Error("boom"));
      outcomes.push(kind(await app.register(person(n), fresh())));
      spy.mockRestore();
    }
    expect(outcomes).toEqual([
      "validation",
      "validation",
      // An existing e-mail is answered as a success (NUT-117 AC-1) but creates no user.
      "ok",
      "validation",
      "validation",
      "INTERNAL",
      "INTERNAL",
    ]);
    expect(await trueGlobal()).toBe(29);
    expect(kind(await app.register(person(8), fresh()))).toBe("ok"); // the 30th
    expect(kind(await app.register(person(9), fresh()))).toBe("lim");
  });

  it("AC12-03 the window is 24 h: successes aged 2 h and 23 h 59 min count, 24 h 01 min do not (and are purged)", async () => {
    await seedGlobal(15, 2 * 3600);
    await seedGlobal(15, 23 * 3600 + 59 * MIN);
    expect(kind(await app.register(person(1), fresh()))).toBe("lim");
    await app.db.authAttempt.deleteMany();
    await seedGlobal(30, 24 * 3600 + MIN);
    expect(kind(await app.register(person(2), fresh()))).toBe("ok");
    expect(
      await app.db.authAttempt.count({
        where: {
          keyType: "GLOBAL",
          success: true,
          attemptedAt: { lt: new Date(Date.now() - 24 * 3600_000) },
        },
      }),
    ).toBe(0);
  });

  it("AC12-03 [record only, A-8] exactly 86 400 s old is outside, by analogy with the ruled 900 s and 3600 s", async () => {
    const now = new Date();
    await app.db.authAttempt.createMany({
      data: Array.from({ length: 30 }, () => ({
        action: "SIGNUP" as const,
        keyType: "GLOBAL" as const,
        keyHash: GLOBAL_HASH,
        success: true,
        attemptedAt: new Date(now.getTime() - 86_400_000),
      })),
    });
    const decision = await app.throttle.throttleSignup({
      clientIp: fresh(),
      email: person(1).email,
      username: person(1).username,
      now,
    });
    expect(decision.allowed).toBe(true);
    if (decision.allowed) await decision.settle(false);
  });

  it.each(["test", "production", "development"])(
    "AC12-05 the cap depends on APP_ENV only: NODE_ENV=%s and VERCEL=1 change nothing",
    async (nodeEnv) => {
      const original = (process.env["NODE_ENV"] as string | undefined) ?? "test";
      vi.stubEnv("NODE_ENV", nodeEnv);
      vi.stubEnv("VERCEL", "1");
      try {
        expect(kind(await app.register(person(1), fresh()))).toBe("ok");
        expect(await trueGlobal()).toBe(1);
      } finally {
        vi.stubEnv("NODE_ENV", original);
        vi.stubEnv("VERCEL", "");
      }
    },
  );

  it("AC12-06 GLOBAL is one constant key for every request, and a different secret gives a different digest", async () => {
    for (let n = 1; n <= 3; n += 1) await app.register(person(n), fresh());
    const hashes = new Set((await globalRows()).map((row) => row.keyHash));
    expect([...hashes]).toEqual([GLOBAL_HASH]);
    expect(oracleKeyHash(QA_OTHER_HMAC_SECRET, "GLOBAL", "global", "signup")).not.toBe(GLOBAL_HASH);
  });

  it("AC12-08 / AC14-01 the reservation comes after IP, EMAIL and USERNAME, before the lookup and the hash; only GLOBAL is ever inserted true; in flight: GLOBAL true, the others false", async () => {
    clearRecording();
    const gate = holdArgon();
    const pending = app.register(person(1), fresh());
    await until(() => gate.entered() >= 1);
    const inFlight = await app.db.authAttempt.findMany({ orderBy: { id: "asc" } });
    expect(inFlight.map((row) => [row.keyType, row.success])).toEqual([
      ["IP", false],
      ["EMAIL", false],
      ["USERNAME", false],
      ["GLOBAL", true],
    ]);
    gate.release();
    expect(kind(await pending)).toBe("ok");
    const sequence = trace().filter((line) => line !== "DELETE auth_attempt");
    expect(sequence.slice(0, 8)).toEqual([
      "INSERT auth_attempt IP success=false",
      "SELECT auth_attempt",
      "INSERT auth_attempt EMAIL success=false",
      "SELECT auth_attempt",
      "INSERT auth_attempt USERNAME success=false",
      "SELECT auth_attempt",
      "INSERT auth_attempt GLOBAL success=true",
      "SELECT auth_attempt",
    ]);
    expect(sequence.indexOf("SELECT app_user")).toBeGreaterThan(7);
    expect(sequence.indexOf("argon2.hash")).toBeGreaterThan(sequence.indexOf("SELECT app_user"));
    // The reservation is autocommit: nothing between the GLOBAL insert and its count.
    expect(
      sequence.indexOf(
        "SELECT auth_attempt",
        sequence.indexOf("INSERT auth_attempt GLOBAL success=true"),
      ),
    ).toBe(7);
    const trueInserts = statements().filter(
      (statement) =>
        statement.kind === "INSERT" &&
        statement.table === "auth_attempt" &&
        statement.columns["success"] === true,
    );
    expect(trueInserts.map((statement) => statement.columns["key_type"])).toEqual(["GLOBAL"]);
    // Settled: the three identifier rows are true after a created user, the reservation stays true.
    expect((await app.db.authAttempt.findMany()).every((row) => row.success)).toBe(true);
  });

  it.each([
    [
      "IP",
      (n: number) => ({
        keyType: "IP" as const,
        space: "ip",
        value: "198.51.100.250",
        count: 10,
        ip: "198.51.100.250",
        n,
      }),
    ],
    [
      "EMAIL",
      (n: number) => ({
        keyType: "EMAIL" as const,
        space: "email",
        value: person(n).email,
        count: 5,
        ip: "198.51.100.251",
        n,
      }),
    ],
    [
      "USERNAME",
      (n: number) => ({
        keyType: "USERNAME" as const,
        space: "username",
        value: person(n).username,
        count: 5,
        ip: "198.51.100.252",
        n,
      }),
    ],
  ])(
    "AC12-08 when the %s key is over its limit, no GLOBAL row is inserted",
    async (_name, make) => {
      const spec = make(1);
      await app.db.authAttempt.createMany({
        data: Array.from({ length: spec.count }, () => ({
          action: "SIGNUP" as const,
          keyType: spec.keyType,
          keyHash: oracleKeyHash(TEST_RATE_LIMIT_SECRET, spec.keyType, spec.space, spec.value),
          success: false,
          attemptedAt: new Date(Date.now() - 60_000),
        })),
      });
      expect(await app.register(person(1), spec.ip)).toEqual(REFUSED);
      expect(await app.db.authAttempt.count({ where: { keyType: "GLOBAL" } })).toBe(0);
    },
  );

  it("AC12-09 release on every outcome except a created user: the number of true GLOBAL rows always equals the number of created users", async () => {
    const auth = app.getAuth();
    let created = 0;
    const check = async (
      called: Called,
      expected: string,
      createsUser = expected === "ok",
    ): Promise<void> => {
      expect(kind(called)).toBe(expected);
      if (createsUser) created += 1;
      expect(await trueGlobal()).toBe(created);
    };
    await check(await app.register(person(1), fresh()), "ok");
    await check(await app.register({ ...person(2), password: "password1" }, fresh()), "validation");
    await check(
      await app.register(
        { username: "qa97_taken", email: person(3).email, password: PASSWORD },
        fresh(),
      ),
      "validation",
    );
    await check(
      await app.register(
        { username: person(4).username, email: "qa97.taken@example.test", password: PASSWORD },
        fresh(),
      ),
      "ok",
      false, // an existing e-mail: the uniform success, no user (NUT-117 AC-1)
    );
    const spy = vi.spyOn(auth.api, "signUpEmail").mockRejectedValueOnce(new Error("library error"));
    await check(await app.register(person(5), fresh()), "INTERNAL");
    spy.mockRestore();
    await check(await app.register(person(6), fresh()), "ok");
    await seedGlobal(30 - created); // fill the cap to exactly 30 true rows
    expect(await trueGlobal()).toBe(30);
    expect(kind(await app.register(person(7), fresh()))).toBe("lim");
    expect(await trueGlobal()).toBe(30); // the over-30 reservation was released too
  });

  it("AC12-10 a failed release never changes the outcome: the result stays, one bookkeeping event is logged, the row stays true and keeps counting", async () => {
    await seedGlobal(29);
    startSqlRecorder((statement) =>
      statement.kind === "UPDATE" && statement.table === "auth_attempt"
        ? new Error("ECONNREFUSED 203.0.113.99:5432")
        : undefined,
    );
    logs.clear();
    const answer = await app.register({ ...person(1), password: "password1" }, fresh());
    expect(kind(answer)).toBe("validation");
    expect(JSON.stringify(answer)).not.toContain("203.0.113.99");
    expect(logs.eventsNamed("auth.throttle.bookkeeping_failed")).toHaveLength(1);
    expect(logs.eventsNamed("auth.throttle.failed")).toHaveLength(0);
    expect(logs.raw.join("\n")).not.toContain("203.0.113.99");
    startSqlRecorder();
    expect(await trueGlobal()).toBe(30);
    expect(kind(await app.register(person(2), fresh()))).toBe("lim"); // accepted over-count, fails closed
  });

  it("AC12-11 the 31st to 40th valid sign-ups get the same result, no user, no read of app_user/auth_account, no mail; each releases its own reservation", async () => {
    await seedGlobal(30);
    const usersBefore = await app.db.appUser.count();
    const outbox = await app.db.emailOutbox.count();
    clearRecording();
    for (let n = 1; n <= 10; n += 1)
      expect(await app.register(person(n), fresh())).toEqual(REFUSED);
    const requestStatements = statements();
    expect(await app.db.appUser.count()).toBe(usersBefore);
    expect(await app.db.emailOutbox.count()).toBe(outbox);
    expect(
      requestStatements.filter((statement) =>
        ["app_user", "auth_account"].includes(statement.table),
      ),
    ).toEqual([]);
    expect(argonOps()).toBe(0);
    expect(await trueGlobal()).toBe(30);
    expect(await app.db.authAttempt.count({ where: { keyType: "GLOBAL" } })).toBe(40);
  });

  it("AC12-12 the reservation is released by row id: a created user's reservation is not flipped by a parallel failing sign-up", async () => {
    for (let round = 1; round <= 3; round += 1) {
      await app.db.authAttempt.deleteMany();
      const good = app.register(person(round), fresh());
      const bad = app.register(
        { username: "qa97_taken", email: person(10 + round).email, password: PASSWORD },
        fresh(),
      );
      expect([kind(await good), kind(await bad)]).toEqual(["ok", "validation"]);
      expect(await trueGlobal()).toBe(1);
      expect(await app.db.authAttempt.count({ where: { keyType: "GLOBAL" } })).toBe(2);
    }
  });
});

describe("AC-13 the client address on a hosted environment", () => {
  it("AC13-10 a missing or garbage header falls into one shared IP key, different from a real address; the 11th is refused", async () => {
    const answers: string[] = [];
    for (let n = 1; n <= 11; n += 1) {
      const header = n % 2 === 0 ? "garbage" : undefined;
      answers.push(kind(await app.register(person(n), header)));
    }
    expect(answers.slice(0, 10)).toEqual(Array(10).fill("ok"));
    expect(answers[10]).toBe("lim");
    const ipHashes = new Set(
      (await app.db.authAttempt.findMany({ where: { keyType: "IP" } })).map((row) => row.keyHash),
    );
    expect([...ipHashes]).toEqual([
      oracleKeyHash(TEST_RATE_LIMIT_SECRET, "IP", "ip", "missing-client-ip"),
    ]);
    expect(kind(await app.register(person(12), "198.51.100.77"))).toBe("ok");
  });
});

describe("X-01 (e) the cap is strict under parallel submits", () => {
  it("12 parallel valid sign-ups at 29 created: at most one more user, never more than 30 true rows", async () => {
    await seedGlobal(29);
    const results = await Promise.all(
      Array.from({ length: 12 }, (_unused, index) => app.register(person(index + 1), fresh())),
    );
    const created = results.filter((result) => kind(result) === "ok").length;
    expect(created).toBeLessThanOrEqual(1);
    expect(await trueGlobal()).toBeLessThanOrEqual(30);
    expect(
      results.filter((result) => kind(result) !== "ok").every((result) => kind(result) === "lim"),
    ).toBe(true);
  });

  it("40 parallel valid sign-ups from an empty cap: created users never exceed 30, and the true rows settle at the number created", async () => {
    let peak = 0;
    let running = true;
    const poller = (async () => {
      while (running as boolean) {
        peak = Math.max(peak, await trueGlobal());
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
    })();
    const results = await Promise.all(
      Array.from({ length: 40 }, (_unused, index) => app.register(person(index + 1), fresh())),
    );
    running = false;
    await poller;
    const created = results.filter((result) => kind(result) === "ok").length;
    // The control is the number of created users. A reservation row is true while it is counted, so a
    // poller can see more than 30 true rows for a moment (the 31st..40th are released at once): recorded.
    expect(created).toBeLessThanOrEqual(30);
    expect(
      await app.db.appUser.count({ where: { username: { startsWith: `qa97_${currentTag}_` } } }),
    ).toBe(created);
    expect(await trueGlobal()).toBe(created);
    // Over-count (fewer than 30) is allowed and recorded; under-count is not possible to observe here.
    const spread = new Map<string, number>();
    for (const result of results) spread.set(kind(result), (spread.get(kind(result)) ?? 0) + 1);
    metric("X-01 (e) 40 parallel from an empty cap: outcomes", JSON.stringify([...spread]));
    metric("X-01 (e) 40 parallel from an empty cap: users created", created);
    metric("X-01 (e) 40 parallel from an empty cap: peak transient true GLOBAL rows", peak);
  });

  it("X-01 (g) in-flight rows count for sign-up: ten rows still in flight (not settled) from one IP, the 11th is refused with 0 Argon2", async () => {
    // Held creations cannot be used here: Better Auth hashes inside its transaction, and the runtime pool
    // holds five connections, so the held requests would starve the 11th of a connection (recorded).
    const address = "198.51.100.240";
    await app.db.authAttempt.createMany({
      data: Array.from({ length: 10 }, () => ({
        action: "SIGNUP" as const,
        keyType: "IP" as const,
        keyHash: oracleKeyHash(TEST_RATE_LIMIT_SECRET, "IP", "ip", address),
        success: false,
        attemptedAt: new Date(Date.now() - 10_000),
      })),
    });
    clearRecording();
    expect(await app.register(person(11), address)).toEqual(REFUSED);
    expect(argonOps()).toBe(0);
  });
});

describe("X-04 (4) the hosted reservation fails closed", () => {
  const POINTS: [string, "INSERT" | "SELECT"][] = [
    ["GLOBAL reservation insert", "INSERT"],
    ["GLOBAL count", "SELECT"],
  ];
  it.each(POINTS)(
    "failure at the %s: generic INTERNAL, 0 Argon2, no user, one auth.throttle.failed naming the GLOBAL key, no leaked text; the next request is decided normally",
    async (_name, statementKind) => {
      const MARKER = "ECONNREFUSED 203.0.113.99:5432";
      let seen = 0;
      startSqlRecorder((statement) => {
        if (statement.kind !== statementKind || statement.table !== "auth_attempt")
          return undefined;
        seen += 1;
        return seen === 4 ? new Error(MARKER) : undefined; // the 4th auth_attempt statement of its kind is the GLOBAL one
      });
      clearRecording();
      logs.clear();
      const users = await app.db.appUser.count();
      const answer = await app.register(person(1), fresh());
      expect(answer).toEqual({
        ok: false,
        error: { code: "INTERNAL", message: messages.Auth.register.errors.internal },
      });
      expect(argonOps()).toBe(0);
      expect(await app.db.appUser.count()).toBe(users);
      expect(logs.eventsNamed("auth.throttle.failed").map((event) => event.key_type)).toEqual([
        "GLOBAL",
      ]);
      expect(JSON.stringify(answer) + logs.raw.join("\n")).not.toContain(MARKER);
      startSqlRecorder();
      await app.db.authAttempt.deleteMany();
      expect(kind(await app.register(person(1), fresh()))).toBe("ok");
    },
  );
});

describe("AC12-09 / QLT-03 a throw after the GLOBAL insert releases the reservation", () => {
  // DEF-032 / NUT-170: fixed, the expected-failure marker is removed.
  it("the count after the reservation insert fails: INTERNAL, and the reservation row is false (architecture 1.0.15: every outcome except a created user releases it)", async () => {
    let seen = 0;
    startSqlRecorder((statement) => {
      if (statement.kind !== "SELECT" || statement.table !== "auth_attempt") return undefined;
      seen += 1;
      return seen === 4 ? new Error("ECONNREFUSED 203.0.113.99:5432") : undefined;
    });
    clearRecording();
    const answer = await app.register(person(1), fresh());
    expect(answer).toMatchObject({ ok: false, error: { code: "INTERNAL" } });
    startSqlRecorder();
    expect(await trueGlobal()).toBe(0);
  });
});
