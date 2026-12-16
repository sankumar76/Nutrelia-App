import { createHash } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type * as ArgonModule from "../../src/server/auth/argon2";
import messages from "../../src/messages/en.json";
import { RETRY_AFTER_SECONDS } from "../../src/config/rate-limits";
import { TEST_RATE_LIMIT_SECRET } from "../support/auth-secret";
import { captureLogs, type Capture } from "../support/qa-logs";
import { qaArgonModule } from "../support/qa-argon";
import {
  intlServerModule,
  nextHeadersModule,
  nextNavigationModule,
  PASSWORD,
  startQaApp,
  WRONG,
  type Called,
  type QaApp,
} from "../support/qa-app";
import { QA_OTHER_HMAC_SECRET } from "../support/qa-hmac-secret";
import { oracleKeyHash } from "../support/rate-limit-oracle";
import {
  clearRecording,
  eventCount,
  startSqlRecorder,
  statements,
  stopSqlRecorder,
  trace,
} from "../support/sql-recorder";

// QA acceptance + integration, NUT-97 AUTH-06 (login throttle): AC-1 .. AC-8 and the shared AC-17
// checks, through the REAL actions and services on a real PostgreSQL (docs/07-qa/NUT-97-test-cases.md
// v0.2, section 7 map). Argon2 is a counting stand-in unless QA_REAL_ARGON=1 (tests/support/qa-argon.ts).
// Tests tagged FLIPS-IN-NUT-118 pin the NUT-97 order of an IP trip; STORY-02.04 rewrites them on purpose.

vi.mock("next/headers", () => nextHeadersModule());
vi.mock("next/headers.js", () => nextHeadersModule());
vi.mock("next/navigation", () => nextNavigationModule());
vi.mock("next-intl/server", () => intlServerModule());
vi.mock("../../src/server/auth/argon2", async (importOriginal) => {
  const actual = await importOriginal<typeof ArgonModule>();
  return { ...actual, ...qaArgonModule(actual) };
});

const LOCK_TEXT = messages.Auth.login.errors.rateLimited;
const LOCKED = {
  ok: false,
  error: { code: "RATE_LIMITED", message: LOCK_TEXT, retryAfter: 900 },
} as const;
const ACCS = Array.from(
  { length: 10 },
  (_unused, index) => `qa97_acc${String(index + 1).padStart(2, "0")}`,
);
const MIN = 60;

let app: QaApp;
let logs: Capture;

type Outcome = string;
function outcome(called: Called): Outcome {
  if ("redirect" in called) return "ok";
  if (called.error.code === "UNAUTHENTICATED") return "bad";
  if (called.error.code === "RATE_LIMITED") return "lim";
  return called.error.code;
}

const argonOps = (): number => eventCount("argon2.hash") + eventCount("argon2.verify");
const sessions = (): Promise<number> => app.db.authSession.count();
const rows = () => app.db.authAttempt.findMany({ orderBy: { id: "asc" } });
const acc = (index: number): string => ACCS[index] ?? "qa97_alice";

beforeAll(async () => {
  app = await startQaApp();
  await app.createAccount("qa97_alice", "qa97.alice@example.test");
  await app.createAccount("qa97_bob", "qa97.bob@example.test");
  await app.createAccount("qa97_victim", "qa97.victim@example.test");
  for (const name of ACCS) await app.createAccount(name, `${name}@example.test`);
  startSqlRecorder();
});
afterAll(async () => {
  stopSqlRecorder();
  await app.stop();
});
beforeEach(async () => {
  await app.db.authAttempt.deleteMany();
  await app.db.authSession.deleteMany();
  logs = captureLogs();
  clearRecording();
});
afterEach(() => {
  logs.restore();
});

/** Fails `count` times against an identifier, returns the outcomes. */
async function fail(identifier: string, count: number, ip?: string): Promise<Outcome[]> {
  const result: Outcome[] = [];
  for (let index = 0; index < count; index += 1)
    result.push(outcome(await app.login(identifier, WRONG, ip)));
  return result;
}

describe("AC-1 lock per account", () => {
  it("AC1-01 the sixth attempt, with the right password, is refused with the exact result, no session and no Argon2", async () => {
    expect(await fail("qa97_alice", 5)).toEqual(["bad", "bad", "bad", "bad", "bad"]);
    expect(argonOps()).toBe(5); // one operation per allowed attempt
    clearRecording();
    const sixth = await app.login("qa97_alice", PASSWORD);
    expect(sixth).toEqual(LOCKED);
    expect(typeof (sixth as { error: { retryAfter: unknown } }).error.retryAfter).toBe("number");
    expect(Object.keys((sixth as { error: object }).error).sort()).toEqual([
      "code",
      "message",
      "retryAfter",
    ]);
    expect(argonOps()).toBe(0);
    expect(await sessions()).toBe(0);
  });

  const MODES: {
    name: string;
    ipFor: (index: number) => string | undefined;
    accountFor: (index: number) => string;
  }[] = [
    { name: "ACCOUNT only", ipFor: () => undefined, accountFor: () => "qa97_alice" },
    {
      name: "ACCOUNT, a different header per attempt",
      ipFor: (index) => `203.0.113.${String(100 + index)}`,
      accountFor: () => "qa97_alice",
    },
    {
      name: "IP only, a different account per attempt",
      ipFor: () => "203.0.113.60",
      accountFor: acc,
    },
  ];
  it.each(MODES)(
    "AC1-02 boundary table, $name: the 5th failure is verified, the 6th refused, a success is never counted",
    async ({ ipFor, accountFor }) => {
      const table: [string, Outcome[]][] = [
        ["FFFFS", ["bad", "bad", "bad", "bad", "ok"]],
        ["FFFFFS", ["bad", "bad", "bad", "bad", "bad", "lim"]],
        ["FFFFFF", ["bad", "bad", "bad", "bad", "bad", "lim"]],
        ["FFFFSF", ["bad", "bad", "bad", "bad", "ok", "bad"]],
        ["FFFFSFF", ["bad", "bad", "bad", "bad", "ok", "bad", "lim"]],
        ["FFFFSSSF", ["bad", "bad", "bad", "bad", "ok", "ok", "ok", "bad"]],
      ];
      for (const [sequence, expected] of table) {
        await app.db.authAttempt.deleteMany();
        const actual: Outcome[] = [];
        for (const [index, step] of sequence.split("").entries()) {
          actual.push(
            outcome(
              await app.login(accountFor(index), step === "S" ? PASSWORD : WRONG, ipFor(index)),
            ),
          );
        }
        expect({ sequence, actual }).toEqual({ sequence, actual: expected });
      }
    },
  );

  it("AC1-03 retryAfter is the exported constant 900", () => {
    expect(RETRY_AFTER_SECONDS.LOGIN).toBe(900);
    expect(LOCKED.error.retryAfter).toBe(RETRY_AFTER_SECONDS.LOGIN);
  });

  it("AC1-04 an open session of the locked account keeps working and is not revoked", async () => {
    expect(outcome(await app.login("qa97_alice", PASSWORD))).toBe("ok");
    expect(await sessions()).toBe(1);
    await fail("qa97_alice", 5);
    expect(outcome(await app.login("qa97_alice", PASSWORD))).toBe("lim");
    expect(await sessions()).toBe(1);
  });

  it("AC1-13 (a) five unresolved non-success rows lock the account", async () => {
    const hash = oracleKeyHash(
      TEST_RATE_LIMIT_SECRET,
      "ACCOUNT",
      "account-id",
      await app.accountId("qa97_alice"),
    );
    for (let minute = 1; minute <= 5; minute += 1) {
      await app.db.authAttempt.create({
        data: {
          action: "LOGIN",
          keyType: "ACCOUNT",
          keyHash: hash,
          success: false,
          attemptedAt: new Date(Date.now() - minute * 2 * MIN * 1000),
        },
      });
    }
    expect(outcome(await app.login("qa97_alice", PASSWORD))).toBe("lim");
  });
});

describe("AC-2 lock per IP", () => {
  it("AC2-01 [FLIPS-IN-NUT-118 for the path assertions] five failures from one IP over a mix, then the sixth for another account with the right password is refused with the same result and 0 Argon2", async () => {
    const ip = "203.0.113.10";
    for (const identifier of [
      "qa97_alice",
      "qa97.alice@example.test",
      "qa97_ghost",
      "qa97.ghost@example.test",
      "qa97 ghost!",
    ]) {
      expect(outcome(await app.login(identifier, WRONG, ip))).toBe("bad");
    }
    clearRecording();
    expect(await app.login("qa97_bob", PASSWORD, ip)).toEqual(LOCKED);
    expect(argonOps()).toBe(0);
    expect(await sessions()).toBe(0);
    // FLIPS-IN-NUT-118: today an over-limit IP still reads the account and writes an ACCOUNT row.
    expect(trace().filter((line) => line === "SELECT app_user")).toHaveLength(1);
    expect(
      trace().filter((line) => line === "INSERT auth_attempt ACCOUNT success=false"),
    ).toHaveLength(1);
  });

  it("AC2-02 boundary: the 5th failure is verified, the 6th refused; another address is free", async () => {
    expect(await fail("qa97_ghost", 5, "203.0.113.10")).toEqual([
      "bad",
      "bad",
      "bad",
      "bad",
      "bad",
    ]);
    expect(outcome(await app.login("qa97_ghost2", WRONG, "203.0.113.10"))).toBe("lim");
    expect(outcome(await app.login("qa97_ghost2", WRONG, "203.0.113.11"))).toBe("bad");
  });

  it("AC2-03 the ACCOUNT key works across IPs: 3 + 2 failures, then the 6th is refused although each IP count is lower", async () => {
    await fail("qa97_alice", 3, "203.0.113.21");
    await fail("qa97_alice", 2, "203.0.113.22");
    expect(outcome(await app.login("qa97_alice", PASSWORD, "203.0.113.22"))).toBe("lim");
  });

  it("AC2-04 on ci without a header there is no IP key: no IP row, six different identifiers never refused", async () => {
    for (const name of [
      "qa97_x1",
      "qa97_x2",
      "qa97_x3",
      "qa97_x4",
      "qa97_x5",
      "qa97_x6",
      "qa97_x7",
    ]) {
      expect(outcome(await app.login(name, WRONG))).toBe("bad");
    }
    expect(await app.db.authAttempt.count({ where: { keyType: "IP" } })).toBe(0);
    expect(await fail("qa97_alice", 6)).toEqual(["bad", "bad", "bad", "bad", "bad", "lim"]);
  });
});

describe("AC-3 one ACCOUNT key per account", () => {
  const VARIANTS = [
    "qa97_alice",
    "QA97_ALICE",
    "Qa97_Alice",
    " qa97_alice ",
    "qa97.alice@example.test",
    "QA97.ALICE@EXAMPLE.TEST",
  ];
  it("AC3-01 every spelling is one distinct key; alice and bob differ; the hash is the oracle's", async () => {
    for (const variant of VARIANTS) await app.login(variant, WRONG);
    await app.login("qa97_bob", WRONG);
    const accountRows = (await rows()).filter((row) => row.keyType === "ACCOUNT");
    expect(new Set(accountRows.map((row) => row.keyHash)).size).toBe(2);
    const aliceHash = oracleKeyHash(
      TEST_RATE_LIMIT_SECRET,
      "ACCOUNT",
      "account-id",
      await app.accountId("qa97_alice"),
    );
    expect(accountRows.filter((row) => row.keyHash === aliceHash)).toHaveLength(VARIANTS.length);
  });

  it.each(["qa97_alice", "Qa97_ALICE", "qa97.alice@example.test"])(
    "AC3-02 the allowance cannot be multiplied by spelling: 2 + 1 + 2 failures, then %s is refused",
    async (variant) => {
      await app.login("qa97_alice", WRONG);
      await app.login("qa97_alice", WRONG);
      await app.login("QA97_ALICE", WRONG);
      await app.login("qa97.alice@example.test", WRONG);
      await app.login("qa97.alice@example.test", WRONG);
      expect(outcome(await app.login(variant, PASSWORD))).toBe("lim");
    },
  );

  it("AC3-03 one read of app_user before any Argon2 for a known and an unknown identifier; a refusal reads it exactly once", async () => {
    for (const identifier of ["qa97_alice", "qa97_ghost"]) {
      clearRecording();
      await app.login(identifier, WRONG);
      const sequence = trace();
      const firstArgon = sequence.findIndex((line) => line.startsWith("argon2"));
      expect(sequence.indexOf("SELECT app_user")).toBeGreaterThan(-1);
      expect(sequence.indexOf("SELECT app_user")).toBeLessThan(firstArgon);
    }
    await fail("qa97_alice", 5);
    clearRecording();
    expect(outcome(await app.login("qa97_alice", WRONG))).toBe("lim");
    expect(trace().filter((line) => line === "SELECT app_user")).toHaveLength(1);
  });

  it("AC3-05 the stored key of 'QA97_ISTANBUL' is the oracle's for the lower-cased text (locale independent, and HMAC layout as documented)", async () => {
    await app.login("QA97_ISTANBUL", WRONG);
    const stored = (await rows()).find((row) => row.keyType === "ACCOUNT")?.keyHash;
    expect(stored).toBe(
      oracleKeyHash(TEST_RATE_LIMIT_SECRET, "ACCOUNT", "identifier", "qa97_istanbul"),
    );
  });

  it("AC3-06 non-ASCII input is an unknown identifier on its own key, never merged with a real account", async () => {
    await app.login("QA97_İSTANBUL", WRONG);
    const stored = (await rows()).find((row) => row.keyType === "ACCOUNT")?.keyHash;
    expect(stored).toBeDefined();
    expect(stored).not.toBe(
      oracleKeyHash(
        TEST_RATE_LIMIT_SECRET,
        "ACCOUNT",
        "account-id",
        await app.accountId("qa97_alice"),
      ),
    );
  });

  it("AC3-07 an unknown identifier equal to the victim's account id does not count against the victim", async () => {
    const victimId = await app.accountId("qa97_victim");
    for (let index = 0; index < 5; index += 1) await app.login(victimId, WRONG);
    expect(outcome(await app.login("qa97_victim", PASSWORD))).toBe("ok");
  });

  it("AC3-08 a name locked as unknown gives the new owner a fresh key", async () => {
    await fail("qa97_ghost", 5);
    expect(outcome(await app.login("qa97_ghost", WRONG))).toBe("lim");
    await app.createAccount("qa97_ghost", "qa97.ghost@example.test");
    expect(outcome(await app.login("qa97_ghost", PASSWORD))).toBe("ok");
  });
});

describe("AC-4 an unknown identifier is indistinguishable", () => {
  it.each(["qa97_ghost", "qa97.ghost@example.test", "qa97 ghost!"])(
    "AC4-01/02 %s: attempts 1..5 give the known-account answer, the 6th the lock result",
    async (identifier) => {
      const known = await app.login("qa97_alice", WRONG);
      for (let index = 0; index < 5; index += 1)
        expect(await app.login(identifier, WRONG)).toEqual(known);
      expect(await app.login(identifier, WRONG)).toEqual(LOCKED);
    },
  );

  it("AC4-03 below the limit and for an ACCOUNT trip, the statement sequence of a known and an unknown identifier is the same", async () => {
    const shape = async (identifier: string): Promise<string[]> => {
      clearRecording();
      await app.login(identifier, WRONG, "203.0.113.31");
      const sequence = trace().filter((line) => line !== "DELETE auth_attempt");
      return sequence.slice(
        0,
        sequence.findIndex((line) => line.startsWith("argon2")),
      );
    };
    expect(await shape("qa97_ghost")).toEqual(await shape("qa97_alice"));
    await app.db.authAttempt.deleteMany();
    await fail("qa97_alice", 5);
    await fail("qa97_ghost", 5);
    clearRecording();
    await app.login("qa97_alice", WRONG);
    const refusedKnown = trace();
    clearRecording();
    await app.login("qa97_ghost", WRONG);
    expect(trace()).toEqual(refusedKnown);
    expect(refusedKnown.some((line) => line.startsWith("argon2"))).toBe(false);
  });

  it("AC4-04 spelling shares one key; a different spelling does not", async () => {
    for (const spelling of ["Qa97_Ghost", "qa97_ghost", "  QA97_GHOST "])
      await app.login(spelling, WRONG);
    await app.login("qa97_ghost2", WRONG);
    expect(
      new Set((await rows()).filter((row) => row.keyType === "ACCOUNT").map((row) => row.keyHash))
        .size,
    ).toBe(2);
  });

  // DEF-030 / NUT-168: expected failure until fixed; remove `.fails` in the fix commit.
  it.fails(
    "AC4-06 (review QLT-01) a 128-character identifier whose lower-case form is longer than the cap is still 'wrong credentials', not a 500",
    async () => {
      const identifier = "İ".repeat(128);
      expect(identifier.toLowerCase().length).toBeGreaterThan(254);
      const answer = await app.login(identifier, WRONG);
      expect({
        outcome: outcome(answer),
        failedEvents: logs.eventsNamed("auth.throttle.failed").length,
      }).toEqual({ outcome: "bad", failedEvents: 0 });
    },
  );
});

describe("AC-5 order and zero Argon2 on refusal", () => {
  it("AC5-01/02 an allowed wrong password with a header: IP insert, count, app_user read, ACCOUNT insert, count, then Argon2; autocommit; insert before count", async () => {
    await app.login("qa97_alice", WRONG, "203.0.113.41");
    const sequence = trace().filter((line) => line !== "DELETE auth_attempt");
    expect(sequence.filter((line) => line.includes("auth_attempt"))).toEqual([
      "INSERT auth_attempt IP success=false",
      "SELECT auth_attempt",
      "INSERT auth_attempt ACCOUNT success=false",
      "SELECT auth_attempt",
    ]);
    const accountInsert = sequence.indexOf("INSERT auth_attempt ACCOUNT success=false");
    const firstArgon = sequence.findIndex((line) => line.startsWith("argon2"));
    expect(accountInsert).toBeLessThan(firstArgon);
    expect(sequence.indexOf("SELECT app_user")).toBeGreaterThan(
      sequence.indexOf("INSERT auth_attempt IP success=false"),
    );
    expect(sequence.indexOf("SELECT app_user")).toBeLessThan(accountInsert);
    expect(sequence.slice(0, accountInsert + 2)).not.toContain("BEGIN");
    expect(
      statements().find(
        (statement) => statement.table === "auth_attempt" && statement.kind !== "DELETE",
      )?.kind,
    ).toBe("INSERT");
    expect(await rows()).toHaveLength(2);
  });

  it("AC5-01 a correct log-in sets success on its own two rows by id, after the Argon2 call", async () => {
    await app.login("qa97_alice", PASSWORD, "203.0.113.42");
    const sequence = trace();
    expect(sequence.lastIndexOf("UPDATE auth_attempt")).toBeGreaterThan(
      sequence.findIndex((line) => line.startsWith("argon2")),
    );
    const update = statements().find(
      (statement) => statement.kind === "UPDATE" && statement.table === "auth_attempt",
    );
    expect(update?.sql).toMatch(/"id" IN \(/);
    expect((await rows()).map((row) => row.success)).toEqual([true, true]);
  });

  const REFUSALS: {
    name: string;
    setup: () => Promise<unknown>;
    attempt: () => Promise<Called>;
  }[] = [
    {
      name: "ACCOUNT known",
      setup: () => fail("qa97_alice", 5),
      attempt: () => app.login("qa97_alice", PASSWORD),
    },
    {
      name: "ACCOUNT unknown id",
      setup: () => fail("qa97_ghost", 5),
      attempt: () => app.login("qa97_ghost", PASSWORD),
    },
    {
      name: "ACCOUNT unknown email",
      setup: () => fail("qa97.ghost@example.test", 5),
      attempt: () => app.login("qa97.ghost@example.test", PASSWORD),
    },
    {
      name: "ACCOUNT malformed",
      setup: () => fail("qa97 ghost!", 5),
      attempt: () => app.login("qa97 ghost!", PASSWORD),
    },
    {
      name: "IP",
      setup: () => fail("qa97_x1", 5, "203.0.113.43"),
      attempt: () => app.login("qa97_bob", PASSWORD, "203.0.113.43"),
    },
  ];
  it.each(REFUSALS)(
    "AC5-03 $name: the refusal makes 0 Argon2 operations, no session, no cookie",
    async ({ setup, attempt }) => {
      await setup();
      clearRecording();
      expect(await attempt()).toEqual(LOCKED);
      expect(argonOps()).toBe(0);
      expect(await sessions()).toBe(0);
    },
  );

  it("AC5-05 both rows are written before verification even when verification throws; the answer is the generic INTERNAL", async () => {
    const spy = vi
      .spyOn(app.getAuth().api, "signInUsername")
      .mockRejectedValueOnce(new Error("boom"));
    const answer = await app.login("qa97_alice", WRONG, "203.0.113.44");
    spy.mockRestore();
    expect(outcome(answer)).toBe("INTERNAL");
    const written = await rows();
    expect(written.map((row) => row.keyType).sort()).toEqual(["ACCOUNT", "IP"]);
    expect(written.every((row) => !row.success)).toBe(true);
    expect(JSON.stringify(answer)).not.toContain("boom");
  });

  it("AC5-07 success flags are written by row id: a correct and a wrong log-in in parallel leave exactly one success row per key", async () => {
    for (let round = 0; round < 3; round += 1) {
      await app.db.authAttempt.deleteMany();
      const [good, bad] = await Promise.all([
        app.login("qa97_alice", PASSWORD, "203.0.113.45"),
        app.login("qa97_alice", WRONG, "203.0.113.45"),
      ]);
      expect([outcome(good), outcome(bad)]).toEqual(["ok", "bad"]);
      const written = await rows();
      expect(written.filter((row) => row.keyType === "ACCOUNT" && row.success)).toHaveLength(1);
      expect(written.filter((row) => row.keyType === "IP" && row.success)).toHaveLength(1);
      expect(written).toHaveLength(4);
    }
  });

  it("AC5-08 input refused before the throttle writes no row and makes no Argon2 call; 50 of them lock nobody; a 1 MB identifier writes no row", async () => {
    const refused: [string, string][] = [
      ["", PASSWORD],
      ["   ", PASSWORD],
      ["qa97_alice", ""],
      ["x".repeat(255), PASSWORD],
      ["qa97_alice", "p".repeat(129)],
    ];
    for (let index = 0; index < 50; index += 1) {
      const [identifier, password] = refused[index % refused.length] ?? ["", ""];
      await app.login(identifier, password, "203.0.113.46");
    }
    expect(await app.db.authAttempt.count()).toBe(0);
    expect(argonOps()).toBe(0);
    const megabyte = await app.loginService.loginUser(
      { identifier: "a".repeat(1_000_000), password: WRONG },
      { clientIp: undefined },
    );
    expect(megabyte).toEqual({ ok: false, failure: "invalid_credentials" });
    expect(await app.db.authAttempt.count()).toBe(0);
    expect(outcome(await app.login("qa97_alice", PASSWORD, "203.0.113.46"))).toBe("ok");
  });
});

describe("AC-6 the window slides", () => {
  it("AC6-01 action level: rows 870 s old still lock, rows 930 s old do not", async () => {
    await fail("qa97_alice", 5);
    await app.age(870); // 30 s margins; the exact second is the helper-level case below
    expect(outcome(await app.login("qa97_alice", PASSWORD))).toBe("lim");
    await app.db.authAttempt.deleteMany();
    await fail("qa97_alice", 5);
    await app.age(930);
    expect(outcome(await app.login("qa97_alice", PASSWORD))).toBe("ok");
  });

  it.each([
    [899, false],
    [900, true],
    [901, true],
  ])(
    "AC6-01 helper level with an injected now: five rows exactly %i s old: allowed = %s (exactly one window old is outside)",
    async (age, allowed) => {
      const now = new Date();
      const hash = oracleKeyHash(TEST_RATE_LIMIT_SECRET, "ACCOUNT", "identifier", "qa97_exact");
      for (let index = 0; index < 5; index += 1) {
        await app.db.authAttempt.create({
          data: {
            action: "LOGIN",
            keyType: "ACCOUNT",
            keyHash: hash,
            success: false,
            attemptedAt: new Date(now.getTime() - age * 1000),
          },
        });
      }
      const decision = await app.throttle.throttleLogin({
        clientIp: undefined,
        identifier: "qa97_exact",
        findAccountId: () => Promise.resolve(undefined),
        now,
      });
      expect(decision.allowed).toBe(allowed);
    },
  );

  const SLIDES: { name: string; ages: number[]; expected: Outcome[] }[] = [
    { name: "all inside (10..14 min): refused", ages: [10, 11, 12, 13, 14], expected: ["lim"] },
    {
      name: "oldest out (16, 8, 6, 4, 2 min): the next is verified, the one after refused",
      ages: [16, 8, 6, 4, 2],
      expected: ["bad", "lim"],
    },
    {
      name: "all outside (16..20 min): five more are verified, then refused",
      ages: [16, 17, 18, 19, 20],
      expected: ["bad", "bad", "bad", "bad", "bad", "lim"],
    },
  ];
  it.each(SLIDES)("AC6-02 sliding, not bucketed: $name", async ({ ages, expected }) => {
    const hash = oracleKeyHash(
      TEST_RATE_LIMIT_SECRET,
      "ACCOUNT",
      "account-id",
      await app.accountId("qa97_alice"),
    );
    for (const minutes of ages) {
      await app.db.authAttempt.create({
        data: {
          action: "LOGIN",
          keyType: "ACCOUNT",
          keyHash: hash,
          success: false,
          attemptedAt: new Date(Date.now() - minutes * MIN * 1000),
        },
      });
    }
    const actual: Outcome[] = [];
    for (let index = 0; index < expected.length; index += 1)
      actual.push(outcome(await app.login("qa97_alice", WRONG)));
    expect(actual).toEqual(expected);
  });

  it("AC6-03 successes do not lock: ten correct log-ins from one account and one IP all succeed", async () => {
    for (let index = 0; index < 10; index += 1)
      expect(outcome(await app.login("qa97_alice", PASSWORD, "203.0.113.47"))).toBe("ok");
  });

  it("AC6-04 counting is by window, not by purge: rows aged 16..23 h stay in the table and are not counted", async () => {
    const hash = oracleKeyHash(
      TEST_RATE_LIMIT_SECRET,
      "ACCOUNT",
      "account-id",
      await app.accountId("qa97_alice"),
    );
    for (const hours of [16, 18, 20, 22, 23]) {
      await app.db.authAttempt.create({
        data: {
          action: "LOGIN",
          keyType: "ACCOUNT",
          keyHash: hash,
          success: false,
          attemptedAt: new Date(Date.now() - hours * 3600_000),
        },
      });
    }
    expect(outcome(await app.login("qa97_alice", WRONG))).toBe("bad");
    expect(await app.db.authAttempt.count({ where: { keyHash: hash } })).toBe(6);
  });

  it("AC6-07 a refused attempt stays a non-success row, even with the right password; refused rows keep counting", async () => {
    await fail("qa97_alice", 5, "203.0.113.48");
    const before = await rows();
    expect(outcome(await app.login("qa97_alice", PASSWORD, "203.0.113.48"))).toBe("lim");
    const after = await rows();
    expect(after).toHaveLength(before.length + 2);
    expect(after.every((row) => !row.success)).toBe(true);
    expect(await sessions()).toBe(0);
    // Recorded design: the oldest failure slides out (4 failures + the refused attempt + this one = 6),
    // and the refused row keeps the lock closed.
    await app.age(901, { id: { in: before.slice(0, 2).map((row) => row.id) } });
    expect(outcome(await app.login("qa97_alice", PASSWORD, "203.0.113.48"))).toBe("lim");
  });

  it("AC6-08 a success never resets or discounts the IP key", async () => {
    const ip = "203.0.113.50";
    for (let index = 0; index < 4; index += 1)
      expect(outcome(await app.login(acc(index), WRONG, ip))).toBe("bad");
    const beforeSuccess = await rows();
    expect(outcome(await app.login(acc(4), PASSWORD, ip))).toBe("ok");
    const afterSuccess = await rows();
    expect(afterSuccess.slice(0, beforeSuccess.length)).toEqual(beforeSuccess);
    expect(afterSuccess.filter((row) => row.success)).toHaveLength(2);
    expect(outcome(await app.login(acc(5), WRONG, ip))).toBe("bad");
    expect(outcome(await app.login(acc(6), WRONG, ip))).toBe("lim");
  });

  it("AC6-08 attacker pattern F S F S ... against distinct victims from one IP never gets more than 5 failures verified", async () => {
    const ip = "203.0.113.51";
    let verifiedFailures = 0;
    for (let index = 0; index < 8; index += 1) {
      if (outcome(await app.login(acc(index), WRONG, ip)) === "bad") verifiedFailures += 1;
      await app.login("qa97_alice", PASSWORD, ip);
    }
    expect(verifiedFailures).toBeLessThanOrEqual(5);
  });

  it("AC6-09 a success never resets the ACCOUNT key (a different IP per attempt)", async () => {
    for (let index = 0; index < 4; index += 1)
      expect(outcome(await app.login("qa97_alice", WRONG, `203.0.113.${String(70 + index)}`))).toBe(
        "bad",
      );
    const beforeSuccess = await rows();
    expect(outcome(await app.login("qa97_alice", PASSWORD, "203.0.113.80"))).toBe("ok");
    expect((await rows()).slice(0, beforeSuccess.length)).toEqual(beforeSuccess);
    expect(outcome(await app.login("qa97_alice", WRONG, "203.0.113.81"))).toBe("bad");
    expect(outcome(await app.login("qa97_alice", WRONG, "203.0.113.82"))).toBe("lim");
  });
});

describe("AC-7 isolation", () => {
  it("AC7-01 the 2 x 2 matrix", async () => {
    await fail("qa97_alice", 5, "203.0.113.90");
    expect(outcome(await app.login("qa97_alice", WRONG, "203.0.113.90"))).toBe("lim");
    expect(outcome(await app.login("qa97_bob", PASSWORD, "203.0.113.91"))).toBe("ok");
    expect(outcome(await app.login("qa97_bob", PASSWORD, "203.0.113.90"))).toBe("lim");
    expect(outcome(await app.login("qa97_alice", PASSWORD, "203.0.113.91"))).toBe("lim");
    expect(outcome(await app.login("qa97_bob", PASSWORD, "203.0.113.91"))).toBe("ok");
    await app.db.authAttempt.deleteMany();
    for (const name of ["u1", "u2", "u3", "u4", "u5"])
      await app.login(`qa97_${name}`, WRONG, "203.0.113.92");
    expect(outcome(await app.login("qa97_alice", PASSWORD, "203.0.113.93"))).toBe("ok");
  });

  it("AC7-02 a login lock never affects sign-up and a sign-up lock never affects login (same IP)", async () => {
    await fail("qa97_alice", 6, "203.0.113.94");
    for (let index = 1; index <= 10; index += 1) {
      const name = `qa97_s${String(index).padStart(2, "0")}`;
      expect(
        await app.register(
          { username: name, email: `${name}@example.test`, password: PASSWORD },
          "203.0.113.94",
        ),
      ).toHaveProperty("redirect");
    }
    await app.db.authAttempt.deleteMany();
    for (let index = 11; index <= 20; index += 1) {
      const name = `qa97_s${String(index).padStart(2, "0")}`;
      await app.register(
        { username: name, email: `${name}@example.test`, password: PASSWORD },
        "203.0.113.95",
      );
    }
    expect(await fail("qa97_alice", 5, "203.0.113.95")).toEqual([
      "bad",
      "bad",
      "bad",
      "bad",
      "bad",
    ]);
  });
});

describe("AC-8 same answer, one log event, no personal data", () => {
  it("AC8-01 the answer matrix: every key gives the identical result and JSON", async () => {
    const answers: [string, Called][] = [];
    await fail("qa97_alice", 5);
    answers.push(["ACCOUNT known", await app.login("qa97_alice", PASSWORD)]);
    for (const identifier of ["qa97_ghost", "qa97.ghost@example.test", "qa97 ghost!"]) {
      await fail(identifier, 5);
      answers.push([`ACCOUNT unknown ${identifier}`, await app.login(identifier, PASSWORD)]);
    }
    await fail("qa97_x1", 5, "203.0.113.101");
    answers.push(["IP", await app.login("qa97_bob", PASSWORD, "203.0.113.101")]);
    await fail("qa97_victim", 5, "203.0.113.102");
    answers.push(["both", await app.login("qa97_victim", PASSWORD, "203.0.113.102")]);
    for (const [name, answer] of answers) {
      expect({ name, answer }).toEqual({ name, answer: LOCKED });
      expect(JSON.stringify(answer)).toBe(JSON.stringify(LOCKED));
    }
  });

  it("AC8-02 retryAfter does not depend on the rows (14 min 59 s old versus just now)", async () => {
    await fail("qa97_alice", 5);
    const fresh = await app.login("qa97_alice", PASSWORD);
    await app.age(870);
    const old = await app.login("qa97_alice", PASSWORD);
    expect(old).toEqual(fresh);
    expect((old as { error: { retryAfter: number } }).error.retryAfter).toBe(900);
  });

  it("AC8-03 one auth.login.throttled event per refusal with key_type only; ACCOUNT for ACCOUNT trips (known and unknown), IP for an IP trip", async () => {
    await fail("qa97_alice", 5);
    await fail("qa97_ghost", 5);
    await fail("qa97_x1", 5, "203.0.113.103");
    logs.clear();
    await app.login("qa97_alice", PASSWORD);
    await app.login("qa97_ghost", PASSWORD);
    await app.login("qa97_bob", PASSWORD, "203.0.113.103");
    const events = logs.eventsNamed("auth.login.throttled");
    expect(events.map((event) => event.key_type)).toEqual(["ACCOUNT", "ACCOUNT", "IP"]);
    for (const event of events)
      expect(Object.keys(event).sort()).toEqual(["event", "key_type", "level"]);
    expect(logs.eventsNamed("auth.login.succeeded")).toHaveLength(0);
    expect(logs.eventsNamed("auth.throttle.failed")).toHaveLength(0);
  });

  it("AC8-04 / X-03 no address, identifier, email, account id, key digest, secret or password in any output, result or row", async () => {
    const markers = [
      "203.0.113.97",
      "2001:db8:97:1::97",
      "2001:db8:97:1",
      "2001:0db8:0097:0001",
      "qa97_leakmarker",
      "qa97.leak@example.test",
      "qa97.leak",
      WRONG,
      PASSWORD,
    ];
    const accountId = await app.accountId("qa97_alice");
    const everything: string[] = [];
    for (const ip of ["203.0.113.97", "2001:db8:97:1::97"]) {
      for (const identifier of ["qa97_leakmarker", "qa97.leak@example.test", "qa97_alice"]) {
        for (let index = 0; index < 6; index += 1)
          everything.push(JSON.stringify(await app.login(identifier, WRONG, ip)));
      }
    }
    everything.push(JSON.stringify(await app.login("qa97_bob", PASSWORD, "203.0.113.97")));
    everything.push(...logs.raw, JSON.stringify(await rows()));
    const haystack = decodeURIComponent(everything.join("\n")).toLowerCase();
    for (const marker of [...markers, accountId])
      expect({ marker, found: haystack.includes(marker.toLowerCase()) }).toEqual({
        marker,
        found: false,
      });
    const output = logs.raw.join("\n");
    for (const row of await rows()) expect(output).not.toContain(row.keyHash);
    expect(output).not.toContain(TEST_RATE_LIMIT_SECRET);
  });
});

describe("AC-17 table shape and timestamps (login rows)", () => {
  it("AC17-05 key_hash is a fixed-length hex HMAC, not an unkeyed hash of any input, and it changes with the secret", async () => {
    await app.login("qa97_alice", WRONG, "203.0.113.110");
    const stored = await rows();
    const accountId = await app.accountId("qa97_alice");
    for (const row of stored) {
      expect(row.keyHash).toMatch(/^[0-9a-f]{64}$/);
      for (const input of [
        accountId,
        "203.0.113.110",
        "qa97_alice",
        `${row.keyType}\0${accountId}`,
      ]) {
        expect(row.keyHash).not.toBe(createHash("sha256").update(input).digest("hex"));
      }
    }
    const ip = stored.find((row) => row.keyType === "IP");
    expect(ip?.keyHash).toBe(oracleKeyHash(TEST_RATE_LIMIT_SECRET, "IP", "ip", "203.0.113.110"));
    expect(ip?.keyHash).not.toBe(oracleKeyHash(QA_OTHER_HMAC_SECRET, "IP", "ip", "203.0.113.110"));
  });

  it("AC17-06 the columns are exactly id, action, key_type, key_hash, success, attempted_at, and no foreign key", async () => {
    const columns = await app.db.$queryRaw<
      { column_name: string }[]
    >`SELECT column_name FROM information_schema.columns WHERE table_name = 'auth_attempt' ORDER BY column_name`;
    expect(columns.map((column) => column.column_name)).toEqual([
      "action",
      "attempted_at",
      "id",
      "key_hash",
      "key_type",
      "success",
    ]);
    const foreignKeys = await app.db.$queryRaw<
      { n: number }[]
    >`SELECT count(*)::int AS n FROM information_schema.table_constraints WHERE table_name = 'auth_attempt' AND constraint_type = 'FOREIGN KEY'`;
    expect(foreignKeys[0]?.n).toBe(0);
  });

  it("AC17-04 the stored attempted_at agrees with the process clock within 5 s", async () => {
    await app.login("qa97_alice", WRONG);
    const [row] = await rows();
    expect(Math.abs((row?.attemptedAt.getTime() ?? 0) - Date.now())).toBeLessThan(5_000);
  });

  it("AC17-01 purge on write: rows 24 h 01 min old are deleted by the next write, 23 h 59 min old are kept; a refused write purges too", async () => {
    const make = (minutes: number, keyHash: string) =>
      app.db.authAttempt.create({
        data: {
          action: "LOGIN",
          keyType: "ACCOUNT",
          keyHash,
          success: false,
          attemptedAt: new Date(Date.now() - minutes * MIN * 1000),
        },
      });
    await make(24 * 60 + 1, "old-a");
    await make(23 * 60 + 59, "new-a");
    await app.login("qa97_alice", WRONG);
    expect(
      (await app.db.authAttempt.findMany({ where: { keyHash: { in: ["old-a", "new-a"] } } })).map(
        (row) => row.keyHash,
      ),
    ).toEqual(["new-a"]);
    await fail("qa97_alice", 4);
    await make(24 * 60 + 5, "old-b");
    expect(outcome(await app.login("qa97_alice", PASSWORD))).toBe("lim");
    expect(await app.db.authAttempt.count({ where: { keyHash: "old-b" } })).toBe(0);
  });
});

describe("AC18-17 retryAfter exists only on RATE_LIMITED", () => {
  it("invalid credentials, a validation refusal and the lock: only the lock carries retryAfter", async () => {
    const hasRetryAfter = (called: Awaited<ReturnType<typeof app.login>>): boolean =>
      "error" in called && "retryAfter" in called.error;
    expect(hasRetryAfter(await app.login("qa97_alice", WRONG))).toBe(false);
    expect(hasRetryAfter(await app.login("", WRONG))).toBe(false);
    for (let index = 0; index < 4; index += 1) await app.login("qa97_alice", WRONG);
    const locked = await app.login("qa97_alice", PASSWORD);
    expect(hasRetryAfter(locked)).toBe(true);
    expect("error" in locked && locked.error.retryAfter).toBe(900);
  });
});
