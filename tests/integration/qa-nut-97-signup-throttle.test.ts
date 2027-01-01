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
import { oracleKeyHash } from "../support/rate-limit-oracle";
import {
  clearRecording,
  eventCount,
  startSqlRecorder,
  statements,
  stopSqlRecorder,
  trace,
} from "../support/sql-recorder";

// QA acceptance + integration, NUT-97 sign-up throttle on `ci` (identifier keys apply, GLOBAL is off):
// AC-9 .. AC-11, AC-13 (integration part), AC-14, AC-15, AC-16 and AC12-04 of docs/07-qa/NUT-97-test-cases.md
// v0.2. The REAL registerAction, services, Better Auth and a real PostgreSQL; Argon2 is a counting
// stand-in unless QA_REAL_ARGON=1. The hosted cap (`APP_ENV=preview`) is in qa-nut-97-signup-hosted.test.ts.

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
const MIN = 60;

let app: QaApp;
let logs: Capture;

const pad = (n: number): string => String(n).padStart(2, "0");
/** A unique person per test (the tag changes with every test), so earlier sign-ups never collide. */
let testCounter = 0;
let currentTag = "t00";
const person = (
  n: number,
  tag = currentTag,
): { username: string; email: string; password: string } => ({
  username: `qa97_${tag}_${pad(n)}`,
  email: `qa97.${tag}.${pad(n)}@example.test`,
  password: PASSWORD,
});
const kind = (called: Called): string => {
  if ("redirect" in called || called.ok) return "ok";
  if (called.error.code === "RATE_LIMITED") return "lim";
  return called.error.code === "CONFLICT"
    ? "conflict"
    : called.error.code === "VALIDATION"
      ? "validation"
      : called.error.code;
};
const users = (): Promise<number> => app.db.appUser.count();
const argonOps = (): number => eventCount("argon2.hash") + eventCount("argon2.verify");
const attemptRows = () => app.db.authAttempt.findMany({ orderBy: { id: "asc" } });

/** Calls the action directly (the caller sets the headers); a success redirect is swallowed. */
async function direct(input: Record<string, unknown>): Promise<void> {
  try {
    await app.actions.registerAction({ privacyConsent: true, ...input });
  } catch (error) {
    if (!(error instanceof Error && error.message === "NEXT_REDIRECT")) throw error;
  }
}

/** Registers `count` valid people from one address, numbered from `first`. */
async function register(
  first: number,
  count: number,
  ip: string,
  tag = currentTag,
): Promise<string[]> {
  const result: string[] = [];
  for (let n = first; n < first + count; n += 1)
    result.push(kind(await app.register(person(n, tag), ip)));
  return result;
}

beforeAll(async () => {
  app = await startQaApp();
  await app.createAccount("qa97_taken", "qa97.taken@example.test");
  startSqlRecorder();
});
afterAll(async () => {
  stopSqlRecorder();
  await app.stop();
});
beforeEach(async () => {
  testCounter += 1;
  currentTag = `t${pad(testCounter)}`;
  await app.db.authAttempt.deleteMany();
  await app.db.authSession.deleteMany();
  nextState().jar.clear();
  logs = captureLogs();
  clearRecording();
});
afterEach(() => {
  logs.restore();
});

describe("AC-9 IP key", () => {
  it("AC9-01 ten valid sign-ups from one IP succeed; the eleventh is refused with the exact result, no user, no Argon2, no cookie", async () => {
    expect(await register(1, 10, "203.0.113.130")).toEqual(Array(10).fill("ok"));
    const usersBefore = await users();
    clearRecording();
    nextState().jar.clear();
    const eleventh = await app.register(person(11), "203.0.113.130");
    expect(eleventh).toEqual(REFUSED);
    expect(Object.keys((eleventh as { error: object }).error).sort()).toEqual([
      "code",
      "message",
      "retryAfter",
    ]);
    expect(argonOps()).toBe(0);
    expect(await users()).toBe(usersBefore);
    expect(await app.db.appUser.count({ where: { username: person(11).username } })).toBe(0);
    expect(nextState().jar.size).toBe(0);
  });

  it("AC9-02 attempts count whether or not they succeed: 4 created + 3 taken User ID + 3 common password = 10, the 11th is refused", async () => {
    const ip = "203.0.113.131";
    expect(await register(1, 4, ip)).toEqual(["ok", "ok", "ok", "ok"]);
    for (let n = 1; n <= 3; n += 1) {
      expect(
        kind(
          await app.register(
            {
              username: "qa97_taken",
              email: `qa97.t${String(n)}@example.test`,
              password: PASSWORD,
            },
            ip,
          ),
        ),
      ).toBe("validation");
    }
    for (let n = 1; n <= 3; n += 1) {
      expect(
        kind(
          await app.register(
            {
              username: `qa97_c${String(n)}`,
              email: `qa97.c${String(n)}@example.test`,
              password: "password1",
            },
            ip,
          ),
        ),
      ).toBe("validation");
    }
    expect(kind(await app.register(person(50), ip))).toBe("lim");
  });

  it("AC9-03 / AC14-03 input refused before the throttle is not counted, not hashed, and locks nobody", async () => {
    const ip = "203.0.113.132";
    const base = { ...person(60), privacyConsent: true };
    const refused: Record<string, unknown>[] = [
      { ...base, email: "not-an-email" },
      { ...base, password: "short1" },
      { ...base, username: "bad name!" },
      { ...base, username: "" },
      { ...base, email: "   " },
      { ...base, username: "u".repeat(21) },
      { ...base, password: `a1${"p".repeat(200)}` },
      { ...base, dateOfBirth: "2015-01-01" },
      { ...base, dateOfBirth: "2999-01-01" },
      { ...base, dateOfBirth: "garbage" },
    ];
    for (let round = 0; round < 3; round += 1) {
      for (const input of refused) {
        nextState().headers = new Headers({ "x-forwarded-for": ip });
        await app.actions.registerAction(input);
      }
    }
    expect(await app.db.authAttempt.count()).toBe(0);
    expect(argonOps()).toBe(0);
    expect(await register(61, 10, ip)).toEqual(Array(10).fill("ok"));
  });

  it("AC9-04 IPv4 and mapped IPv6 feed one key; an IPv6 /64 is one key and a neighbouring /64 is another", async () => {
    expect(await register(70, 6, "203.0.113.133")).toEqual(Array(6).fill("ok"));
    expect(await register(76, 4, "::ffff:203.0.113.133")).toEqual(Array(4).fill("ok"));
    expect(kind(await app.register(person(80), "203.0.113.133"))).toBe("lim");
    for (let host = 1; host <= 10; host += 1) {
      expect(kind(await app.register(person(100 + host), `2001:db8:5:5::${String(host)}`))).toBe(
        "ok",
      );
    }
    expect(kind(await app.register(person(120), "2001:db8:5:5:ffff::9"))).toBe("lim");
    expect(kind(await app.register(person(121), "2001:db8:5:6::1"))).toBe("ok");
  });

  it("AC9-05 a refusal has no side effects: no user, account, profile, session, e-mail", async () => {
    const ip = "203.0.113.134";
    await register(130, 10, ip);
    const counts = async () => [
      await users(),
      await app.db.authAccount.count(),
      await app.db.profile.count(),
      await app.db.authSession.count(),
      await app.db.emailOutbox.count(),
    ];
    const before = await counts();
    expect(kind(await app.register(person(140), ip))).toBe("lim");
    expect(await counts()).toEqual(before);
  });

  it("AC9-06 a refused sign-up still writes its attempt rows (recorded, they feed lock extension and table growth)", async () => {
    const ip = "203.0.113.135";
    await register(150, 10, ip);
    const before = await app.db.authAttempt.count();
    await app.register(person(160), ip);
    expect(await app.db.authAttempt.count()).toBe(before + 3);
  });

  it("AC9-07 the login counting rule must not leak into sign-up: SUCCESSFUL sign-up rows count for IP, EMAIL and USERNAME", async () => {
    const seed = (
      keyType: "IP" | "EMAIL" | "USERNAME",
      space: string,
      value: string,
      count: number,
    ) =>
      app.db.authAttempt.createMany({
        data: Array.from({ length: count }, () => ({
          action: "SIGNUP" as const,
          keyType,
          keyHash: oracleKeyHash(TEST_RATE_LIMIT_SECRET, keyType, space, value),
          success: true,
          attemptedAt: new Date(Date.now() - MIN * 1000),
        })),
      });
    await seed("IP", "ip", "203.0.113.136", 10);
    expect(kind(await app.register(person(170), "203.0.113.136"))).toBe("lim");
    await app.db.authAttempt.deleteMany();
    await seed("EMAIL", "email", person(171).email, 5);
    expect(kind(await app.register(person(171), "203.0.113.137"))).toBe("lim");
    await app.db.authAttempt.deleteMany();
    await seed("USERNAME", "username", person(172).username, 5);
    expect(kind(await app.register(person(172), "203.0.113.138"))).toBe("lim");
    // Reverse: successful LOGIN rows are not counted.
    await app.db.authAttempt.deleteMany();
    const aliceId = await app.accountId("qa97_taken");
    await app.db.authAttempt.createMany({
      data: [
        ...Array.from({ length: 6 }, () => ({
          action: "LOGIN" as const,
          keyType: "ACCOUNT" as const,
          keyHash: oracleKeyHash(TEST_RATE_LIMIT_SECRET, "ACCOUNT", "account-id", aliceId),
          success: true,
          attemptedAt: new Date(),
        })),
        ...Array.from({ length: 6 }, () => ({
          action: "LOGIN" as const,
          keyType: "IP" as const,
          keyHash: oracleKeyHash(TEST_RATE_LIMIT_SECRET, "IP", "ip", "203.0.113.139"),
          success: true,
          attemptedAt: new Date(),
        })),
      ],
    });
    expect(kind(await app.login("qa97_taken", PASSWORD, "203.0.113.139"))).toBe("ok");
  });
});

describe("AC-10 EMAIL key and AC-11 USERNAME key", () => {
  it("AC10-01 one e-mail from different IPs and User IDs: attempts 1..5 are processed, the 6th is refused with the same result as AC9-01", async () => {
    const attempts: string[] = [];
    for (let n = 1; n <= 5; n += 1) {
      attempts.push(
        kind(
          await app.register(
            { username: `qa97_e${pad(n)}`, email: "qa97.shared@example.test", password: PASSWORD },
            `203.0.113.${String(140 + n)}`,
          ),
        ),
      );
    }
    // An existing e-mail is answered like a new one (NUT-117 AC-1); it still counts on the key.
    expect(attempts).toEqual(Array(5).fill("ok"));
    expect(
      await app.register(
        { username: "qa97_e06", email: "qa97.shared@example.test", password: PASSWORD },
        "203.0.113.150",
      ),
    ).toEqual(REFUSED);
  });

  it("AC10-02 the e-mail is trimmed and lower-cased into one key; a plus alias is a separate key", async () => {
    for (const [index, email] of [
      "QA97.Norm@Example.TEST",
      "qa97.norm@example.test",
      "qa97.norm+1@example.test",
    ].entries()) {
      await app.register(
        { username: `qa97_n${pad(index)}`, email, password: PASSWORD },
        `203.0.113.${String(160 + index)}`,
      );
    }
    const emailKeys = (await attemptRows())
      .filter((row) => row.keyType === "EMAIL")
      .map((row) => row.keyHash);
    expect(emailKeys[0]).toBe(emailKeys[1]);
    expect(emailKeys[2]).not.toBe(emailKeys[0]);
    expect(emailKeys[0]).toBe(
      oracleKeyHash(TEST_RATE_LIMIT_SECRET, "EMAIL", "email", "qa97.norm@example.test"),
    );
  });

  it("AC10-03 the 6th refusal is identical whether the e-mail has an account or never did", async () => {
    const run = async (email: string, first: number): Promise<Called> => {
      await app.db.authAttempt.deleteMany();
      for (let n = 0; n < 5; n += 1)
        await app.register(
          { username: `qa97_f${pad(first + n)}`, email, password: PASSWORD },
          `203.0.113.${String(170 + n)}`,
        );
      return app.register(
        { username: `qa97_f${pad(first + 9)}`, email, password: PASSWORD },
        "203.0.113.179",
      );
    };
    const known = await run("qa97.taken@example.test", 1);
    const fresh = await run("qa97.never@example.test", 20);
    expect(known).toEqual(REFUSED);
    expect(fresh).toEqual(known);
  });

  it("AC11-01/02 one User ID (any case) from different IPs and e-mails: the 6th is refused; an existing and a free User ID give the same answer", async () => {
    const run = async (name: string, variants: string[]): Promise<Called> => {
      await app.db.authAttempt.deleteMany();
      for (let n = 0; n < 5; n += 1) {
        await app.register(
          {
            username: variants[n % variants.length] ?? name,
            email: `qa97.${name}${String(n)}@example.test`,
            password: PASSWORD,
          },
          `203.0.113.${String(180 + n)}`,
        );
      }
      return app.register(
        { username: name, email: `qa97.${name}x@example.test`, password: PASSWORD },
        "203.0.113.189",
      );
    };
    const existing = await run("qa97_taken", ["Qa97_Taken", "QA97_TAKEN", "qa97_taken"]);
    const free = await run("qa97_dupfree", ["Qa97_DupFree", "QA97_DUPFREE", "qa97_dupfree"]);
    expect(existing).toEqual(REFUSED);
    expect(free).toEqual(REFUSED);
    const usernameKeys = new Set(
      (await attemptRows()).filter((row) => row.keyType === "USERNAME").map((row) => row.keyHash),
    );
    expect(usernameKeys.size).toBe(1);
  });

  it("AC11-03 the keys are independent of each other and of IP: each alone can refuse", async () => {
    // EMAIL over its limit with every other key fresh.
    for (let n = 0; n < 5; n += 1)
      await app.register(
        { username: `qa97_i${pad(n)}`, email: "qa97.iso@example.test", password: PASSWORD },
        `203.0.113.${String(190 + n)}`,
      );
    expect(
      kind(
        await app.register(
          { username: "qa97_iso_fresh", email: "qa97.iso@example.test", password: PASSWORD },
          "203.0.113.200",
        ),
      ),
    ).toBe("lim");
    expect(
      kind(
        await app.register(
          { username: "qa97_iso_fresh", email: "qa97.iso.fresh@example.test", password: PASSWORD },
          "203.0.113.200",
        ),
      ),
    ).toBe("ok");
  });
});

describe("AC-13 client address through the real action (ci)", () => {
  it("AC13-11 a missing or garbage header writes no IP row; other forwarding headers are ignored", async () => {
    for (const value of [undefined, "garbage", "unknown", "999.9.9.9"]) {
      nextState().headers = new Headers(value === undefined ? {} : { "x-forwarded-for": value });
      await direct({ ...person(200 + String(value).length), dateOfBirth: "1990-01-01" });
    }
    nextState().headers = new Headers({
      "x-real-ip": "203.0.113.201",
      forwarded: "for=203.0.113.202",
      "x-vercel-forwarded-for": "203.0.113.203",
      "cf-connecting-ip": "203.0.113.204",
    });
    await direct({ ...person(99), dateOfBirth: "1990-01-01" });
    expect(await app.db.authAttempt.count({ where: { keyType: "IP" } })).toBe(0);
  });

  it("AC13-12 spoofing on ci (the header is trusted as sent): rotating it cannot dodge the EMAIL or USERNAME key", async () => {
    const answers: string[] = [];
    for (let n = 0; n < 6; n += 1)
      answers.push(
        kind(
          await app.register(
            { username: `qa97_sp${pad(n)}`, email: "qa97.spoof@example.test", password: PASSWORD },
            `198.51.100.${String(10 + n)}`,
          ),
        ),
      );
    expect(answers[5]).toBe("lim");
    const names: string[] = [];
    for (let n = 0; n < 6; n += 1)
      names.push(
        kind(
          await app.register(
            {
              username: "qa97_spoofname",
              email: `qa97.sn${pad(n)}@example.test`,
              password: PASSWORD,
            },
            `198.51.100.${String(30 + n)}`,
          ),
        ),
      );
    expect(names[5]).toBe("lim");
  });
});

describe("AC-14 order in registerUser", () => {
  it("AC14-01 an allowed sign-up: no DB before the schema, then IP, EMAIL, USERNAME inserts each followed by a count, then the User ID lookup, then Argon2, then the create", async () => {
    clearRecording();
    expect(kind(await app.register(person(210), "203.0.113.210"))).toBe("ok");
    const sequence = trace().filter((line) => line !== "DELETE auth_attempt");
    expect(sequence.slice(0, 6)).toEqual([
      "INSERT auth_attempt IP success=false",
      "SELECT auth_attempt",
      "INSERT auth_attempt EMAIL success=false",
      "SELECT auth_attempt",
      "INSERT auth_attempt USERNAME success=false",
      "SELECT auth_attempt",
    ]);
    const lookup = sequence.indexOf("SELECT app_user");
    expect(lookup).toBeGreaterThan(5);
    expect(lookup).toBeLessThan(sequence.indexOf("argon2.hash"));
    expect(sequence.indexOf("argon2.hash")).toBeLessThan(sequence.indexOf("INSERT app_user"));
    expect(sequence.some((line) => line.includes("GLOBAL"))).toBe(false);
    // The throttle statements are autocommit: no BEGIN before the Better Auth transaction.
    expect(sequence.indexOf("BEGIN")).toBeGreaterThan(5);
    expect(sequence.lastIndexOf("UPDATE auth_attempt")).toBeGreaterThan(sequence.indexOf("COMMIT"));
  });

  it("AC14-02 a refused sign-up does nothing later; a common password and a taken User ID are answered as RATE_LIMITED, not as field errors", async () => {
    const ip = "203.0.113.211";
    await register(220, 10, ip);
    clearRecording();
    const refused = await app.register(
      { username: "qa97_taken", email: "qa97.taken@example.test", password: "password1" },
      ip,
    );
    expect(refused).toEqual(REFUSED);
    expect(
      statements().filter((statement) =>
        ["app_user", "auth_account", "profile", "auth_session"].includes(statement.table),
      ),
    ).toEqual([]);
    expect(
      statements().filter(
        (statement) => statement.kind === "INSERT" && statement.table !== "auth_attempt",
      ),
    ).toEqual([]);
    expect(argonOps()).toBe(0);
  });

  it("AC14-04 the throttle statements are not inside the Better Auth transaction", async () => {
    await app.register(person(230), "203.0.113.212");
    const all = trace();
    const begin = all.indexOf("BEGIN");
    const commit = all.indexOf("COMMIT");
    const inside = all.slice(begin, commit).filter((line) => line.includes("auth_attempt"));
    expect(inside).toEqual([]);
  });
});

describe("AC-15 refusal answer and log", () => {
  it("AC15-06 the same result whichever key tripped (IP, EMAIL, USERNAME)", async () => {
    await register(240, 10, "203.0.113.213");
    const byIp = await app.register(person(250), "203.0.113.213");
    for (let n = 0; n < 5; n += 1)
      await app.register(
        { username: `qa97_k${pad(n)}`, email: "qa97.keymail@example.test", password: PASSWORD },
        `203.0.113.${String(214 + n)}`,
      );
    const byEmail = await app.register(
      { username: "qa97_k20", email: "qa97.keymail@example.test", password: PASSWORD },
      "203.0.113.230",
    );
    for (let n = 0; n < 5; n += 1)
      await app.register(
        { username: "qa97_keyname", email: `qa97.kn${pad(n)}@example.test`, password: PASSWORD },
        `203.0.113.${String(231 + n)}`,
      );
    const byName = await app.register(
      { username: "qa97_keyname", email: "qa97.kn20@example.test", password: PASSWORD },
      "203.0.113.240",
    );
    for (const answer of [byIp, byEmail, byName]) {
      expect(answer).toEqual(REFUSED);
      expect(JSON.stringify(answer)).toBe(JSON.stringify(REFUSED));
    }
  });

  it("AC15-07 one auth.signup.throttled event per refusal with key_type only, and no personal data in any output", async () => {
    await register(260, 10, "203.0.113.241");
    for (let n = 0; n < 5; n += 1)
      await app.register(
        { username: `qa97_l${pad(n)}`, email: "qa97.leak@example.test", password: PASSWORD },
        `203.0.113.${String(242 + n)}`,
      );
    logs.clear();
    const answers = [
      await app.register(person(270), "203.0.113.241"),
      await app.register(
        { username: "qa97_l20", email: "qa97.leak@example.test", password: PASSWORD },
        "203.0.113.250",
      ),
    ];
    const events = logs.eventsNamed("auth.signup.throttled");
    expect(events.map((event) => event.key_type)).toEqual(["IP", "EMAIL"]);
    for (const event of events)
      expect(Object.keys(event).sort()).toEqual(["event", "key_type", "level"]);
    const haystack = [...logs.raw, JSON.stringify(answers), JSON.stringify(await attemptRows())]
      .join("\n")
      .toLowerCase();
    for (const marker of [
      "203.0.113.241",
      "203.0.113.250",
      "qa97.leak@example.test",
      "qa97_l20",
      PASSWORD.toLowerCase(),
    ]) {
      expect({ marker, found: haystack.includes(marker) }).toEqual({ marker, found: false });
    }
    for (const row of await attemptRows()) expect(row.keyHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("AC15-QLT01 (analogue of AC4-06) a long e-mail whose lower-case form grows past the cap is still handled, not a 500", async () => {
    const email = `${"İ".repeat(60)}@example.test`;
    const parsed = await import("../../src/lib/contracts/auth").then((module) =>
      module.registerSchema.safeParse({ ...person(280), email, dateOfBirth: "1990-01-01" }),
    );
    if (!parsed.success) return; // refused by the schema before the throttle: nothing to test
    expect(["ok", "conflict", "validation"]).toContain(
      kind(await app.register({ ...person(280), email }, "203.0.113.251")),
    );
  });
});

describe("AC-16 the window slides", () => {
  it("AC16-01 action level (30 s margins; the exact second is the helper-level case): rows 3570 s old still refuse, rows 3630 s old do not", async () => {
    const ip = "203.0.113.252";
    await register(290, 10, ip);
    await app.age(3570); // 30 s inside the window: a margin for the time the ten sign-ups took
    expect(kind(await app.register(person(300), ip))).toBe("lim");
    await app.db.authAttempt.deleteMany();
    await register(310, 10, ip);
    await app.age(3630);
    expect(kind(await app.register(person(320), ip))).toBe("ok");
  });

  it.each([
    [3599, false],
    [3600, true],
    [3601, true],
  ])(
    "AC16-01 helper level with an injected now: five EMAIL rows exactly %i s old: allowed = %s (exactly one window old is outside)",
    async (age, allowed) => {
      const now = new Date();
      const hash = oracleKeyHash(
        TEST_RATE_LIMIT_SECRET,
        "EMAIL",
        "email",
        "qa97.exact@example.test",
      );
      for (let index = 0; index < 5; index += 1) {
        await app.db.authAttempt.create({
          data: {
            action: "SIGNUP",
            keyType: "EMAIL",
            keyHash: hash,
            success: false,
            attemptedAt: new Date(now.getTime() - age * 1000),
          },
        });
      }
      const decision = await app.throttle.throttleSignup({
        clientIp: undefined,
        email: "qa97.exact@example.test",
        username: "qa97_exact",
        now,
      });
      expect(decision.allowed).toBe(allowed);
    },
  );

  it("AC16-02 each key slides on its own: EMAIL rows aged 61 min are out while IP rows aged 59 min still count", async () => {
    const ipHash = oracleKeyHash(TEST_RATE_LIMIT_SECRET, "IP", "ip", "203.0.113.253");
    const emailHash = oracleKeyHash(TEST_RATE_LIMIT_SECRET, "EMAIL", "email", person(330).email);
    await app.db.authAttempt.createMany({
      data: [
        ...Array.from({ length: 5 }, () => ({
          action: "SIGNUP" as const,
          keyType: "EMAIL" as const,
          keyHash: emailHash,
          success: false,
          attemptedAt: new Date(Date.now() - 61 * MIN * 1000),
        })),
        ...Array.from({ length: 10 }, () => ({
          action: "SIGNUP" as const,
          keyType: "IP" as const,
          keyHash: ipHash,
          success: false,
          attemptedAt: new Date(Date.now() - 59 * MIN * 1000),
        })),
      ],
    });
    expect(kind(await app.register(person(330), "203.0.113.254"))).toBe("ok"); // EMAIL is out, other IP
    expect(kind(await app.register(person(331), "203.0.113.253"))).toBe("lim"); // IP still counts
  });

  const SLIDES: { name: string; ages: number[]; expected: string[] }[] = [
    {
      name: "ten rows aged 40..58 min: refused",
      ages: [40, 42, 44, 46, 48, 50, 52, 54, 56, 58],
      expected: ["lim"],
    },
    {
      name: "oldest of ten aged 62 min: nine count, the next is allowed, the one after refused",
      ages: [62, 40, 42, 44, 46, 48, 50, 52, 54, 56],
      expected: ["ok", "lim"],
    },
  ];
  it.each(SLIDES)(
    "AC16-03 sliding, not bucketed (IP key, limit 10): $name",
    async ({ ages, expected }) => {
      const hash = oracleKeyHash(TEST_RATE_LIMIT_SECRET, "IP", "ip", "198.51.100.200");
      for (const minutes of ages) {
        await app.db.authAttempt.create({
          data: {
            action: "SIGNUP",
            keyType: "IP",
            keyHash: hash,
            success: false,
            attemptedAt: new Date(Date.now() - minutes * MIN * 1000),
          },
        });
      }
      const actual: string[] = [];
      for (const [index] of expected.entries())
        actual.push(kind(await app.register(person(340 + index), "198.51.100.200")));
      expect(actual).toEqual(expected);
    },
  );
});

describe("AC-12 (ci) no GLOBAL key off the hosted preview", () => {
  it("AC12-04 31 sign-ups all succeed, and no GLOBAL row or GLOBAL statement exists", async () => {
    const answers: string[] = [];
    for (let n = 0; n < 31; n += 1)
      answers.push(kind(await app.register(person(n), `198.51.100.${String(n + 20)}`)));
    expect(answers).toEqual(Array(31).fill("ok"));
    expect(await app.db.authAttempt.count({ where: { keyType: "GLOBAL" } })).toBe(0);
    expect(trace().some((line) => line.includes("GLOBAL"))).toBe(false);
  });
});

describe("AC-17 sign-up rows hold no raw data", () => {
  it("AC17-05 only keyed digests: no IP, e-mail, User ID or password in any column", async () => {
    await app.register(
      { username: "qa97_leakmarker", email: "qa97.leak2@example.test", password: PASSWORD },
      "203.0.113.97",
    );
    await app.register(
      { username: "qa97_leakmark2", email: "qa97.leak3@example.test", password: PASSWORD },
      "2001:db8:97:1::97",
    );
    const dump = JSON.stringify(await attemptRows()).toLowerCase();
    for (const marker of [
      "203.0.113.97",
      "2001:db8:97:1",
      "qa97_leakmarker",
      "qa97.leak2",
      "qa97.leak3",
      "qa97_leakmark2",
      PASSWORD.toLowerCase(),
    ]) {
      expect({ marker, found: dump.includes(marker) }).toEqual({ marker, found: false });
    }
    const keyTypes = (await attemptRows()).map((row) => row.keyType).sort();
    expect(keyTypes).toEqual(["EMAIL", "EMAIL", "IP", "IP", "USERNAME", "USERNAME"]);
  });
});
