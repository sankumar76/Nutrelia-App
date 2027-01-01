import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type * as ActionsModule from "../../src/actions/auth";
import { CONSENT_VERSION } from "../../src/config/consent";
import messages from "../../src/messages/en.json";
import { Prisma } from "../../src/generated/prisma/client";
import { addDays, yearsBefore } from "../acceptance/nut-19/age-oracle";
import { TEST_AUTH_SECRET, TEST_RATE_LIMIT_SECRET } from "../support/auth-secret";
import { createMigratedDatabase, connect, snapshotDatabase, type TestDatabase } from "./setup";

// QA integration tests for NUT-19 through the real `registerAction`, the real service, Better Auth,
// Argon2 and PostgreSQL 17 (architecture section 13: no database mocks). Only `redirect` (a throw in
// Next.js) and the translations (the real en.json) are stand-ins. Cases AC1-01, AC1-02, AC1-05 to
// AC1-09, AC2-01, AC2-02, AC2-05, AC3-03, AC5-01 to AC5-03, AC6-01 to AC6-04, AC7-01, AC7-04 of
// docs/07-qa/NUT-19-test-cases.md. Dates of birth are computed or synthetic, never a person's.

const { redirect, mailTasks } = vi.hoisted(() => ({
  redirect: vi.fn((): never => {
    throw new Error("NEXT_REDIRECT");
  }),
  mailTasks: [] as (() => unknown)[],
}));
vi.mock("next/navigation", () => ({ redirect }));
// The verification mail leaves through `after()`; there is no request here, so its tasks are queued
// and run by the test that counts mails (NUT-117).
vi.mock("next/server", () => ({
  after: (task: () => unknown) => {
    mailTasks.push(task);
  },
}));
vi.mock("next-intl/server", async () => (await import("../support/intl")).intlServerMock());
// The action boundary reads the request ID the proxy forwarded (NUT-116 AC-1); there is no request here.
vi.mock("next/headers", () => ({ headers: () => Promise.resolve(new Headers()) }));
// The action reads the client address from the request headers (NUT-97); there is no request here,
// and the throttle treats a missing address as no IP key on `ci`.
vi.mock("../../src/server/rate-limit/request-ip", () => ({
  readClientIp: () => Promise.resolve(undefined),
}));

type GlobalWithDb = typeof globalThis & { nutreliaDb?: { $disconnect(): Promise<void> } };
const errors = messages.Auth.register.errors;
const BLOCK = errors.underAge;
const INVALID = errors.dateOfBirthInvalid;
const PASSWORD = "Tr0ub4dor&3 horse";

// The server clock is faked (only `Date`; faking timers wholesale hangs the pool and Argon2):
// 06:00 UTC on 18 Dec 2026 is 11:30 IST the same day.
const NOW = "2026-12-18T06:00:00.000Z";
const TODAY = "2026-12-18";
const EIGHTEEN_TODAY = yearsBefore(TODAY, 18); // 2008-12-18
const MINOR_BY_A_DAY = addDays(EIGHTEEN_TODAY, 1); // 17 years 364 days

let database: TestDatabase;
let actions: typeof ActionsModule;
let counter = 0;

function form(over: Record<string, unknown> = {}) {
  counter += 1;
  const id = `qa19${String(counter)}${Math.random().toString(36).slice(2, 7)}`;
  return {
    username: `QA_${id}`.slice(0, 20),
    email: `${id}@qa19.example.test`,
    dateOfBirth: "1990-01-01",
    password: PASSWORD,
    privacyConsent: true,
    ...over,
  };
}

/** Runs the action; an adult's success is the uniform `ok` Result (NUT-117: no redirect, no session). */
async function submit(
  input: unknown,
): Promise<"accepted" | Awaited<ReturnType<typeof actions.registerAction>>> {
  const result = await actions.registerAction(input);
  return result.ok ? "accepted" : result;
}

const tables = async () => (await snapshotDatabase(database.db)).tables;

/**
 * Every table except `auth_attempt`. The sign-up throttle (NUT-97) records an attempt before the
 * account is written and keeps the row when the write fails: a failed attempt still counts, by design.
 */
const tablesWithoutThrottle = async () => {
  return Object.fromEntries(
    Object.entries(await tables()).filter(([name]) => name !== "auth_attempt"),
  );
};

interface Orphans {
  usersWithoutProfile: number;
  profilesWithoutUser: number;
}
async function orphans(): Promise<Orphans> {
  const [row] = await database.db.$queryRaw<Orphans[]>(Prisma.sql`SELECT
    (SELECT count(*)::int FROM app_user u WHERE NOT EXISTS (SELECT 1 FROM profile p WHERE p.user_id = u.id)) AS "usersWithoutProfile",
    (SELECT count(*)::int FROM profile p WHERE NOT EXISTS (SELECT 1 FROM app_user u WHERE u.id = p.user_id)) AS "profilesWithoutUser"`);
  if (row === undefined) throw new Error("no orphan row");
  return row;
}

async function storedDob(email: string): Promise<string | undefined> {
  const rows = await database.db.$queryRaw<{ dob: string }[]>(
    Prisma.sql`SELECT p.date_of_birth::text AS dob FROM profile p JOIN app_user u ON u.id = p.user_id WHERE u.email = ${email.toLowerCase()}`,
  );
  return rows[0]?.dob;
}

let captured: string[] = [];
const restore: (() => void)[] = [];

beforeAll(async () => {
  database = await createMigratedDatabase();
  vi.resetModules();
  vi.stubEnv("APP_ENV", "ci");
  vi.stubEnv("EMAIL_TRANSPORT", "outbox");
  vi.stubEnv("DATABASE_URL", database.url);
  vi.stubEnv("DATABASE_URL_UNPOOLED", database.url);
  vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
  vi.stubEnv("RATE_LIMIT_HMAC_SECRET", TEST_RATE_LIMIT_SECRET);
  actions = await import("../../src/actions/auth");
});

afterAll(async () => {
  const holder = globalThis as GlobalWithDb;
  await holder.nutreliaDb?.$disconnect();
  delete holder.nutreliaDb;
  vi.unstubAllEnvs();
  await database.drop();
});

beforeEach(() => {
  captured = [];
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(NOW));
  redirect.mockClear();
  const write = (chunk: unknown) =>
    captured.push(typeof chunk === "string" ? chunk : JSON.stringify(chunk));
  for (const name of ["error", "log", "warn", "info", "debug"] as const) {
    vi.spyOn(console, name).mockImplementation((...args: unknown[]) => {
      captured.push(args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" "));
    });
  }
  for (const stream of [process.stdout, process.stderr]) {
    const original = stream.write.bind(stream);
    // The spy records the chunk and forwards it unchanged.
    stream.write = (chunk: unknown, ...rest: unknown[]) => {
      write(chunk);
      return original(chunk as string, ...(rest as []));
    };
    restore.push(() => {
      stream.write = original;
    });
  }
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  while (restore.length > 0) restore.pop()?.();
});

describe("AC1-01, AC1-02 an adult through the real action", () => {
  it("creates one user, one profile with the typed day, one credential account (Argon2id) and no session (NUT-117 AC-1)", async () => {
    const input = form({ dateOfBirth: EIGHTEEN_TODAY });
    expect(await submit(input)).toBe("accepted");
    expect(redirect).not.toHaveBeenCalled();
    expect(await storedDob(input.email)).toBe(EIGHTEEN_TODAY);
    const [row] = await database.db.$queryRaw<
      { users: number; profiles: number; accounts: number; sessions: number; hash: string }[]
    >(Prisma.sql`SELECT
      (SELECT count(*)::int FROM app_user WHERE email = ${input.email}) AS users,
      (SELECT count(*)::int FROM profile p JOIN app_user u ON u.id = p.user_id WHERE u.email = ${input.email}) AS profiles,
      (SELECT count(*)::int FROM auth_account a JOIN app_user u ON u.id = a.user_id WHERE u.email = ${input.email}) AS accounts,
      (SELECT count(*)::int FROM auth_session s JOIN app_user u ON u.id = s.user_id WHERE u.email = ${input.email}) AS sessions,
      (SELECT a.password FROM auth_account a JOIN app_user u ON u.id = a.user_id WHERE u.email = ${input.email}) AS hash`);
    expect(row).toMatchObject({ users: 1, profiles: 1, accounts: 1, sessions: 0 });
    expect(row?.hash).toMatch(/^\$argon2id\$/u);
    expect(await orphans()).toEqual({ usersWithoutProfile: 0, profilesWithoutUser: 0 });
  });

  it("AC1-04 the user, the credential account and the profile were written in one transaction (same xmin), so no compensating delete was used", async () => {
    const input = form();
    expect(await submit(input)).toBe("accepted");
    const [row] = await database.db.$queryRaw<{ u: string; a: string; p: string }[]>(
      Prisma.sql`SELECT u.xmin::text AS u, a.xmin::text AS a, p.xmin::text AS p
        FROM app_user u JOIN auth_account a ON a.user_id = u.id JOIN profile p ON p.user_id = u.id
        WHERE u.email = ${input.email}`,
    );
    expect(row?.p).toBeDefined();
    expect(row?.p).toBe(row?.u);
    expect(row?.a).toBe(row?.u);
  });

  it.each(["UTC", "Pacific/Kiritimati", "America/Los_Angeles", "Pacific/Pago_Pago"])(
    "AC1-02 stores exactly the typed day when the server process runs in %s (a Date-in-local-zone bug shifts it)",
    async (zone) => {
      const previous = process.env["TZ"];
      process.env["TZ"] = zone;
      try {
        for (const dob of ["1985-03-31", "2000-02-29", "1990-01-01", "1999-12-31"]) {
          const input = form({ dateOfBirth: dob });
          expect(await submit(input)).toBe("accepted");
          expect(await storedDob(input.email), `${dob} in ${zone}`).toBe(dob);
        }
      } finally {
        if (previous === undefined) delete process.env["TZ"];
        else process.env["TZ"] = previous;
      }
    },
  );

  it("AC1-02 the column is a `date` (no time part, no zone)", async () => {
    const rows = await database.db.$queryRaw<{ data_type: string }[]>(
      Prisma.sql`SELECT data_type FROM information_schema.columns WHERE table_name = 'profile' AND column_name = 'date_of_birth'`,
    );
    expect(rows[0]?.data_type).toBe("date");
  });

  it("AC1-09 mass assignment: role, status, emailVerified, consent and profile columns in the payload are all ignored", async () => {
    const input = form();
    expect(
      await submit({
        ...input,
        role: "ADMIN",
        status: "DEACTIVATED",
        emailVerified: true,
        consentVersion: "v9",
        heightCm: 250,
        onboardingCompletedAt: "2020-01-01T00:00:00Z",
        firstName: "Injected",
        date_of_birth: "2009-01-01",
        profile: { dateOfBirth: "2009-01-01" },
      }),
    ).toBe("accepted");
    const user = await database.db.appUser.findUnique({
      where: { email: input.email },
      select: {
        role: true,
        status: true,
        emailVerified: true,
        consentVersion: true,
        profile: true,
      },
    });
    expect(user).toMatchObject({
      role: "USER",
      status: "ACTIVE",
      emailVerified: false,
      // The server's own version, not the "v9" that was sent (NUT-119 AC-5).
      consentVersion: CONSENT_VERSION,
    });
    expect(user?.profile).toMatchObject({
      heightCm: null,
      onboardingCompletedAt: null,
      firstName: null,
      onboardingStep: 0,
    });
    expect(await storedDob(input.email)).toBe("1990-01-01");
  });

  it("AC1-07 a double submit of the same form creates exactly one user and one profile", async () => {
    const input = form();
    mailTasks.length = 0;
    const results = await Promise.all([submit(input), submit(input)]);
    for (const task of mailTasks.splice(0)) await task();
    // NUT-117 AC-1: the loser is told the User ID is taken or, when the library finds the email
    // before it writes, gets the uniform success. Which of the two depends on timing.
    expect(results).toContain("accepted");
    for (const result of results.filter((r) => r !== "accepted")) {
      expect(result).toMatchObject({
        ok: false,
        error: { fieldErrors: { username: [errors.usernameTaken] } },
      });
    }
    expect(await database.db.appUser.count({ where: { email: input.email } })).toBe(1);
    expect(await database.db.profile.count({ where: { user: { email: input.email } } })).toBe(1);
    expect(await database.db.emailOutbox.count({ where: { toAddress: input.email } })).toBe(1);
    expect(await orphans()).toEqual({ usersWithoutProfile: 0, profilesWithoutUser: 0 });
  });
});

describe("AC2-01, AC2-02, AC5-01 a minor through the real action: the block, zero rows, no change to existing rows", () => {
  it("answers VALIDATION with the verbatim block message and the UNDERAGE reason, and changes no row in any table", async () => {
    const existing = form();
    expect(await submit(existing)).toBe("accepted");
    const before = await tables();
    const result = await submit(form({ dateOfBirth: MINOR_BY_A_DAY }));
    expect(result).toEqual({
      ok: false,
      error: { code: "VALIDATION", message: BLOCK, reason: "UNDERAGE" },
    });
    expect(BLOCK).toBe(
      "Nutrelia is for people aged 18 and over, so we cannot create this account. We have not saved any of your details.",
    );
    expect(await tables()).toEqual(before); // row counts and content hashes of every table
    expect(redirect).not.toHaveBeenCalled(); // a sign-up never redirects (NUT-117)
  });

  it("AC2-02 age sweep: 0, 1, 10, 16, 17 and 17y364d are blocked; 18y0d, 18y1d, 40, 100 are accepted", async () => {
    const blocked = [
      TODAY,
      yearsBefore(TODAY, 1),
      yearsBefore(TODAY, 10),
      yearsBefore(TODAY, 16),
      yearsBefore(TODAY, 17),
      MINOR_BY_A_DAY,
    ];
    for (const dob of blocked) {
      const before = await tables();
      const result = await submit(form({ dateOfBirth: dob }));
      expect(result, dob).toMatchObject({
        ok: false,
        error: { code: "VALIDATION", message: BLOCK },
      });
      expect(await tables(), dob).toEqual(before);
    }
    for (const dob of [
      EIGHTEEN_TODAY,
      addDays(EIGHTEEN_TODAY, -1),
      yearsBefore(TODAY, 40),
      yearsBefore(TODAY, 100),
    ]) {
      const input = form({ dateOfBirth: dob });
      expect(await submit(input), dob).toBe("accepted");
      expect(await storedDob(input.email)).toBe(dob);
    }
  });

  it("AC2-04 five blocked attempts leave no reservation: the same User ID and email then register as an adult", async () => {
    const input = form({ dateOfBirth: MINOR_BY_A_DAY });
    for (let i = 0; i < 5; i += 1) {
      expect(await submit(input)).toMatchObject({ ok: false });
    }
    expect(await submit({ ...input, dateOfBirth: EIGHTEEN_TODAY })).toBe("accepted");
  });

  it("AC2-05 the answer is identical whether the email, the User ID, both or neither already exist (no enumeration)", async () => {
    const taken = form();
    expect(await submit(taken)).toBe("accepted");
    const other = form();
    const minor = { dateOfBirth: MINOR_BY_A_DAY };
    const answers = [
      await submit({ ...other, ...minor }),
      await submit({ ...other, email: taken.email, ...minor }),
      await submit({ ...other, username: taken.username, ...minor }),
      await submit({ ...taken, ...minor }),
    ];
    for (const answer of answers) expect(answer).toEqual(answers[0]);
  });

  it("AC6-01 / AC6-03 a minor with a taken User ID and email, a weak password, a bad email and a bad User ID sees only the block", async () => {
    const taken = form();
    expect(await submit(taken)).toBe("accepted");
    const before = await tables();
    const result = await submit({ ...taken, password: "abc", dateOfBirth: MINOR_BY_A_DAY });
    expect(result).toEqual({
      ok: false,
      error: { code: "VALIDATION", message: BLOCK, reason: "UNDERAGE" },
    });
    const messy = await submit({
      username: "a",
      email: "nope",
      password: "x",
      dateOfBirth: MINOR_BY_A_DAY,
    });
    expect(messy).toEqual({
      ok: false,
      error: { code: "VALIDATION", message: BLOCK, reason: "UNDERAGE" },
    });
    expect(JSON.stringify(messy)).not.toMatch(/usernameInvalid|Use 3 to 20|name@example/u);
    expect(await tables()).toEqual(before);
  });
});

describe("AC4, AC5-02 invalid and hostile dates through the real action: VALIDATION, never INTERNAL, nothing written", () => {
  const hostile: [string, unknown][] = [
    ["empty string", ""],
    ["spaces", "   "],
    ["wrong order", "05/01/2008"],
    ["short month", "2008-1-5"],
    ["compact", "20080105"],
    ["ISO timestamp", "2008-01-05T00:00:00Z"],
    ["31 Feb", "2009-02-31"],
    ["29 Feb non-leap", "2009-02-29"],
    ["before 1900", "1899-12-31"],
    ["tomorrow", addDays(TODAY, 1)],
    ["next year", "2027-12-18"],
    ["year 9999", "9999-12-31"],
    ["null", null],
    ["undefined", undefined],
    ["number", 19900101],
    ["boolean", true],
    ["array of two (adult second)", ["2010-01-01", "1990-01-01"]],
    ["object with valueOf", { valueOf: () => "1990-01-01" }],
    ["object with toString", { toString: () => "1990-01-01" }],
    ["a Date object", new Date("1990-01-01")],
    ["a BigInt", 19900101n],
    ["10,000 characters", "1".repeat(10_000)],
  ];

  it.each(hostile)(
    "%s answers VALIDATION with the date field message, writes nothing, and does not echo the value",
    async (_name, value) => {
      const before = await tables();
      const result = await submit(form({ dateOfBirth: value }));
      expect(result).toMatchObject({
        ok: false,
        error: { code: "VALIDATION", fieldErrors: { dateOfBirth: [INVALID] } },
      });
      expect(
        JSON.stringify(result, (_k, v: unknown) => (typeof v === "bigint" ? "big" : v)),
      ).not.toContain("9999-12-31");
      expect(await tables()).toEqual(before);
    },
  );

  it("a missing key behaves like an empty date; every field error is shown together with the date error", async () => {
    const { dateOfBirth: _omitted, ...withoutDate } = form();
    expect(_omitted).toBeDefined();
    const before = await tables();
    expect(await submit(withoutDate)).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", fieldErrors: { dateOfBirth: [INVALID] } },
    });
    const many = await submit({ username: "a", email: "nope", password: "x", dateOfBirth: "" });
    expect(many).toMatchObject({
      ok: false,
      error: {
        fieldErrors: {
          username: [errors.usernameInvalid],
          email: [errors.emailInvalid],
          dateOfBirth: [INVALID],
        },
      },
    });
    expect(await tables()).toEqual(before);
  });

  it("AC4-03 a valid date that is only young (today, yesterday) is the block, never 'Enter a valid date'", async () => {
    for (const dob of [TODAY, addDays(TODAY, -1)]) {
      const result = await submit(form({ dateOfBirth: dob }));
      expect(result).toMatchObject({ ok: false, error: { message: BLOCK } });
      expect(JSON.stringify(result)).not.toContain(INVALID);
    }
  });

  it("AC5-03 an extra profile.dateOfBirth or date_of_birth key cannot replace the checked date", async () => {
    const before = await tables();
    const result = await submit({
      ...form({ dateOfBirth: MINOR_BY_A_DAY }),
      date_of_birth: "1980-01-01",
      profile: { dateOfBirth: "1980-01-01" },
    });
    expect(result).toMatchObject({ ok: false, error: { message: BLOCK } });
    expect(await tables()).toEqual(before);
    const adult = form({ dateOfBirth: "1990-05-05" });
    expect(
      await submit({
        ...adult,
        date_of_birth: "2020-01-01",
        profile: { dateOfBirth: "2020-01-01" },
      }),
    ).toBe("accepted");
    expect(await storedDob(adult.email)).toBe("1990-05-05"); // the checked value is the stored value
  });
});

describe("AC3-03 clock cases T-01 to T-06 through the real action (the IST date, not the UTC date, decides)", () => {
  const rows: [string, string, "adult" | "minor"][] = [
    // now (UTC), DOB, expected
    ["2026-12-17T18:29:59.999Z", "2008-12-18", "minor"], // T-01, 17 Dec 23:59:59 IST
    ["2026-12-17T18:30:00.000Z", "2008-12-18", "adult"], // T-02, IST midnight, 18th birthday
    ["2026-12-17T23:59:59.000Z", "2008-12-18", "adult"], // T-03, UTC-date bug window
    ["2026-12-18T18:29:59.999Z", "2008-12-18", "adult"], // T-04, still the birthday
    ["2026-12-18T18:30:00.000Z", "2008-12-19", "adult"], // T-05, next IST day
    ["2026-12-17T18:30:00.000Z", "2008-12-19", "minor"], // T-02 other side
  ];
  it.each(rows)("at %s a date of birth of %s is %s", async (now, dob, expected) => {
    vi.setSystemTime(new Date(now));
    const input = form({ dateOfBirth: dob });
    const result = await submit(input);
    if (expected === "adult") {
      expect(result).toBe("accepted");
      expect(await storedDob(input.email)).toBe(dob);
    } else {
      expect(result).toMatchObject({ ok: false, error: { message: BLOCK } });
    }
  });

  it("T-06 at 00:01 IST a person born 'today in India' is blocked as age 0, not told the date is in the future", async () => {
    vi.setSystemTime(new Date("2026-12-17T18:31:00Z"));
    const result = await submit(form({ dateOfBirth: "2026-12-18" }));
    expect(result).toMatchObject({ ok: false, error: { message: BLOCK } });
    expect(JSON.stringify(result)).not.toContain(INVALID);
  });

  it("the 29 February cases through the action: 28 Feb blocked, 1 Mar allowed (c, d); today 29 Feb 2028: 28 Feb 2010 allowed, 1 Mar 2010 blocked (e)", async () => {
    const check = async (now: string, dob: string) => {
      vi.setSystemTime(new Date(now));
      const result = await submit(form({ dateOfBirth: dob }));
      return result === "accepted" ? "allowed" : "blocked";
    };
    // 11:30 IST on the day in question.
    expect(await check("2026-02-28T06:00:00Z", "2008-02-29")).toBe("blocked");
    expect(await check("2026-03-01T06:00:00Z", "2008-02-29")).toBe("allowed");
    expect(await check("2028-02-29T06:00:00Z", "2010-02-28")).toBe("allowed");
    expect(await check("2028-02-29T06:00:00Z", "2010-03-01")).toBe("blocked");
  });
});

/** Static DDL text (the table names are fixed in this file, never input) as a `Prisma.sql` object. */
const run = (text: string) => database.db.$executeRaw(Prisma.sql([text]));

/** A trigger that raises on every insert into `table`, as real SQL (no mock). */
async function injectFault(table: string): Promise<() => Promise<void>> {
  const name = `qa19_fail_${table}`;
  await run(
    `CREATE FUNCTION ${name}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'qa injected'; END $$`,
  );
  await run(
    `CREATE TRIGGER ${name} BEFORE INSERT ON ${table} FOR EACH ROW EXECUTE FUNCTION ${name}()`,
  );
  return async () => {
    await run(`DROP TRIGGER ${name} ON ${table}`);
    await run(`DROP FUNCTION ${name}()`);
  };
}

describe("AC1-05, AC1-06, AC7-04 failure injection with real SQL: all or nothing, no leak", () => {
  it("sign-up writes no session, so a failing insert into auth_session cannot touch it (NUT-117 AC-1)", async () => {
    const remove = await injectFault("auth_session");
    try {
      expect(await submit(form({}))).toBe("accepted");
    } finally {
      await remove();
    }
  });

  it.each(["profile", "auth_account"])(
    "a failure inserting into %s leaves zero rows in every table, a generic INTERNAL answer with no SQL, no date and no value, and no half-state",
    async (table) => {
      const before = await tablesWithoutThrottle();
      const canary = "1987-06-05";
      const remove = await injectFault(table);
      const input = form({ dateOfBirth: canary });
      let result: Awaited<ReturnType<typeof submit>>;
      try {
        result = await submit(input);
      } finally {
        await remove();
      }
      expect(result).toMatchObject({
        ok: false,
        error: { code: "INTERNAL", message: errors.internal },
      });
      const text = JSON.stringify(result);
      for (const secret of [
        canary,
        input.email,
        input.username,
        PASSWORD,
        "qa injected",
        "INSERT",
        "trigger",
        "prisma",
      ]) {
        expect(text, secret).not.toContain(secret);
      }
      expect(await tablesWithoutThrottle()).toEqual(before);
      // No half-state blocks the User ID or the email afterwards.
      expect(await submit(input)).toBe("accepted");
      expect(await orphans()).toEqual({ usersWithoutProfile: 0, profilesWithoutUser: 0 });
    },
  );
});

describe("AC6-02, AC6-04 an under-18 or invalid attempt touches no table (lock technique, with a sensitivity run)", () => {
  it("answers inside 3 s while another connection holds ACCESS EXCLUSIVE on every auth table; an adult does not", async () => {
    const holder = connect(database.url);
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const locked = holder.$transaction(
      async (tx) => {
        await tx.$executeRaw`LOCK TABLE app_user, profile, auth_account, auth_session, auth_verification IN ACCESS EXCLUSIVE MODE`;
        await held;
      },
      { timeout: 60_000, maxWait: 10_000 },
    );
    // The adult submit below waits on the lock and outlives the 3 s race; it is awaited after the
    // release so it cannot write a user and a profile while the next test is counting rows.
    let adultInFlight: Promise<unknown> = Promise.resolve();
    let adultResult: unknown;
    const within = async (work: Promise<unknown>) =>
      Promise.race([
        work,
        new Promise<string>((r) =>
          setTimeout(() => {
            r("timed out");
          }, 3000),
        ),
      ]);
    try {
      await new Promise((r) =>
        setTimeout(() => {
          r(undefined);
        }, 500),
      );
      const taken = form();
      expect(await within(submit({ ...taken, dateOfBirth: MINOR_BY_A_DAY }))).toMatchObject({
        ok: false,
        error: { message: BLOCK },
      });
      expect(await within(submit({ ...taken, dateOfBirth: "2009-02-29" }))).toMatchObject({
        ok: false,
        error: { fieldErrors: { dateOfBirth: [INVALID] } },
      });
      expect(await within(submit({ ...taken, dateOfBirth: "" }))).toMatchObject({ ok: false });
      adultInFlight = submit({ ...taken, dateOfBirth: "1990-01-01" });
      expect(await within(adultInFlight)).toBe("timed out");
    } finally {
      release();
      try {
        await locked;
      } finally {
        await holder.$disconnect();
      }
      // Settle the sign-up in every case, but never let its outcome replace an earlier failure.
      adultResult = await adultInFlight.catch((error: unknown) => error);
    }
    expect(adultResult).toBe("accepted");
  }, 30_000);
});

describe("AC6-05 an adult with a taken email or User ID still behaves as NUT-17 defines, with no profile for the loser", () => {
  it("a taken User ID is a field error, a taken email is the uniform success, and neither leaves a profile", async () => {
    const first = form();
    expect(await submit(first)).toBe("accepted");
    const profilesBefore = await database.db.profile.count();
    const sameName = await submit({ ...form(), username: first.username });
    expect(sameName).toMatchObject({
      ok: false,
      error: { fieldErrors: { username: [errors.usernameTaken] } },
    });
    const sameEmail = await submit({ ...form(), email: first.email });
    expect(sameEmail).toBe("accepted");
    expect(await database.db.profile.count()).toBe(profilesBefore);
    expect(await orphans()).toEqual({ usersWithoutProfile: 0, profilesWithoutUser: 0 });
  });
});

describe("AC7-01 the date of birth is in no log line, stdout or stderr write, or response", () => {
  const CANARY = "2009-08-18"; // a minor on 18 Dec 2026
  const forms = [
    "2009-08-18",
    "18/08/2009",
    "18/8/2009",
    "08/18/2009",
    "Aug 18, 2009",
    "18 Aug 2009",
    "Tue Aug 18 2009",
    "2009-08-18T00:00:00",
    "19900101",
  ];
  it("minor, invalid, hostile, failure-injected and adult attempts print and return nothing that contains the date", async () => {
    const results: unknown[] = [];
    results.push(await submit(form({ dateOfBirth: CANARY })));
    results.push(await submit(form({ dateOfBirth: "2009-02-30" })));
    results.push(await submit(form({ dateOfBirth: ["2009-08-18", "1990-01-01"] })));
    results.push(await submit(form({ dateOfBirth: { toString: () => CANARY } })));
    const remove = await injectFault("profile");
    try {
      results.push(await submit(form({ dateOfBirth: "1990-08-18" })));
    } finally {
      await remove();
    }
    results.push(await submit(form({ dateOfBirth: "1990-08-18" })));
    const everything = `${captured.join("\n")}\n${JSON.stringify(results)}`;
    for (const shape of forms.slice(0, 8)) expect(everything, shape).not.toContain(shape);
    expect(everything).not.toContain("1990-08-18");
    expect(everything).not.toContain(PASSWORD);
    expect(everything).not.toMatch(/@qa19\.example\.test/u);
  });
});
