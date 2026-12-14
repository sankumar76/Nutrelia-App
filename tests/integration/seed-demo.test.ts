import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { verify } from "@node-rs/argon2";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type * as ArgonCoreModule from "../../src/server/auth/argon2-core";
import * as argonCore from "../../src/server/auth/argon2-core";
import { isAdult } from "../../src/lib/age";
import {
  DEMO_DATE_OF_BIRTH,
  DEMO_PASSWORD_VARIABLE,
  resolveDemoPassword,
  seedDemoAccounts,
} from "../../prisma/seed/demo-accounts";
import { ADULT_TODAY } from "../support/adult-registration";
import { createMigratedDatabase, runSeed, snapshotDatabase, type TestDatabase } from "./setup";

// NUT-18 AC-8 and the PO seed rules a to d (comment 14728): the demo accounts, against a real
// PostgreSQL 17. The seed runs as a child process, as `prisma db seed` runs it. Passwords are
// generated for each run; none is written down.

// A call-through spy on the seed's hasher, so one test can run a rival seed at the right moment.
vi.mock("../../src/server/auth/argon2-core", async (importOriginal) => {
  const actual = await importOriginal<typeof ArgonCoreModule>();
  return { ...actual, hashPassword: vi.fn(actual.hashPassword) };
});

// The variable's name comes from the seed, not from a string here (QLT-01), so the NUT-17 scan that
// keeps the real value out of tests can cover this file like any other.
const PASSWORD_VARIABLE = DEMO_PASSWORD_VARIABLE;
const generated = () => `Dm-${randomBytes(9).toString("hex")}`;

/** The columns the assertions read, listed (no `SELECT *`). */
const DEMO_COLUMNS = {
  id: true,
  username: true,
  displayUsername: true,
  email: true,
  emailVerified: true,
  role: true,
  status: true,
  accounts: { select: { password: true, providerId: true, accountId: true } },
} as const;

describe("resolveDemoPassword (rule b)", () => {
  it.each([undefined, "", "   "])(
    "on preview a missing value (%j) fails and names the variable",
    (value) => {
      const result = resolveDemoPassword(
        value === undefined ? {} : { [PASSWORD_VARIABLE]: value },
        "preview",
      );
      expect(result.kind).toBe("fail");
      if (result.kind === "fail") expect(result.message).toContain(PASSWORD_VARIABLE);
    },
  );

  it.each(["local", "ci"] as const)(
    "on %s a missing value skips with one line naming the variable",
    (appEnv) => {
      const result = resolveDemoPassword({}, appEnv);
      expect(result.kind).toBe("skip");
      if (result.kind === "skip") {
        expect(result.message).toContain(PASSWORD_VARIABLE);
        expect(result.message.split("\n")).toHaveLength(1);
      }
    },
  );

  it("uses a set value as it is, without trimming", () => {
    const value = ` ${generated()} `;
    expect(resolveDemoPassword({ [PASSWORD_VARIABLE]: value }, "ci")).toEqual({
      kind: "use",
      password: value,
    });
  });

  // SEC-04: the demo IDs are public and there is no throttle yet, so a weak value is refused.
  it.each([
    ["too short", "short1"],
    ["shorter than 16 characters", "Abcdefg12345678"],
    ["too long", `a1${"x".repeat(127)}`],
    ["with no number", "x".repeat(20)],
    ["with no letter", "1".repeat(20)],
  ])("fails on a value that is %s, naming only the variable", (_name, value) => {
    const result = resolveDemoPassword({ [PASSWORD_VARIABLE]: value }, "local");
    expect(result.kind).toBe("fail");
    if (result.kind === "fail") {
      expect(result.message).toContain(PASSWORD_VARIABLE);
      expect(result.message).not.toContain(value);
    }
  });
});

describe("AC-8: the demo accounts", () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createMigratedDatabase();
  });
  afterAll(async () => {
    await database.drop();
  });

  /** The two demo users with their one credential account each, by User ID. */
  async function demoRows() {
    const users = await database.db.appUser.findMany({
      where: { username: { in: ["demo_one", "demo_two"] } },
      orderBy: { username: "asc" },
      select: DEMO_COLUMNS,
    });
    return users.flatMap(({ accounts, ...user }) =>
      accounts.map((account) => ({ ...user, ...account, password: account.password ?? "" })),
    );
  }

  async function wipe(): Promise<void> {
    await database.db.appUser.deleteMany();
  }

  it.each(["local", "ci", "preview"])(
    "creates exactly the two accounts with APP_ENV=%s (AC-8)",
    async (appEnv) => {
      await wipe();
      const password = generated();
      const run = runSeed({
        APP_ENV: appEnv,
        DATABASE_URL_UNPOOLED: database.url,
        [PASSWORD_VARIABLE]: password,
      });
      expect(run.status, run.stderr).toBe(0);

      const rows = await demoRows();
      expect(rows.map((row) => [row.username, row.displayUsername, row.email])).toEqual([
        ["demo_one", "demo_one", "demo1@example.test"],
        ["demo_two", "demo_two", "demo2@example.test"],
      ]);
      for (const row of rows) {
        // Rule a: verified, a seed-only exception to the sign-up default.
        expect(row).toMatchObject({
          emailVerified: true,
          role: "USER",
          status: "ACTIVE",
          providerId: "credential",
        });
        expect(row.accountId).toBe(row.id);
        expect(row.password.startsWith("$argon2id$v=19$m=19456,t=2,p=1$")).toBe(true);
        // Checked with the library itself, not the module under test.
        await expect(verify(row.password, password)).resolves.toBe(true);
      }
      expect(rows[0]?.password).not.toBe(rows[1]?.password);
      expect(await database.db.appUser.count()).toBe(2);
    },
  );

  it("changes nothing when it runs a second time (AC-8, rule c)", async () => {
    await wipe();
    const env = {
      APP_ENV: "preview",
      DATABASE_URL_UNPOOLED: database.url,
      [PASSWORD_VARIABLE]: generated(),
    };
    expect(runSeed(env).status).toBe(0);
    const afterFirst = await snapshotDatabase(database.db);
    const rowsFirst = await demoRows();

    const second = runSeed(env);
    expect(second.status, second.stderr).toBe(0);
    expect(second.stdout).toContain("Seed finished");
    expect(await snapshotDatabase(database.db)).toEqual(afterFirst);
    expect(await demoRows()).toEqual(rowsFirst);
  });

  it("changes only the password hash when the password changes, and leaves sessions alone (rule c)", async () => {
    await wipe();
    const first = generated();
    const second = generated();
    const base = { APP_ENV: "preview", DATABASE_URL_UNPOOLED: database.url };
    expect(runSeed({ ...base, [PASSWORD_VARIABLE]: first }).status).toBe(0);
    const before = await demoRows();
    const one = before[0];
    expect(one).toBeDefined();
    await database.db.authSession.create({
      data: {
        id: "s-1",
        token: "tok-1",
        expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
        userId: one?.id ?? "",
      },
    });
    const userBefore = await database.db.appUser.findMany({ orderBy: { id: "asc" } });
    const sessionBefore = await database.db.authSession.findMany();

    const run = runSeed({ ...base, [PASSWORD_VARIABLE]: second });
    expect(run.status, run.stderr).toBe(0);

    const after = await demoRows();
    for (const row of after) {
      await expect(verify(row.password, second)).resolves.toBe(true);
      await expect(verify(row.password, first)).resolves.toBe(false);
    }
    expect(await database.db.appUser.findMany({ orderBy: { id: "asc" } })).toEqual(userBefore);
    expect(await database.db.authSession.findMany()).toEqual(sessionBefore);
    expect(after.map((row) => [row.id, row.email, row.username])).toEqual(
      before.map((row) => [row.id, row.email, row.username]),
    );
  });

  it("never logs the password or a hash, on success or on the changed-password run (AC-8)", async () => {
    await wipe();
    const first = generated();
    const second = generated();
    const base = { APP_ENV: "ci", DATABASE_URL_UNPOOLED: database.url };
    for (const password of [first, second, second]) {
      const run = runSeed({ ...base, [PASSWORD_VARIABLE]: password });
      const output = run.stdout + run.stderr;
      expect(output).not.toContain(first);
      expect(output).not.toContain(second);
      expect(output).not.toContain("$argon2");
    }
  });

  it("is not tripped by a missing password on local or ci: skips, says so once, exits 0 (rule b)", async () => {
    await wipe();
    for (const appEnv of ["local", "ci"]) {
      const run = runSeed({
        APP_ENV: appEnv,
        DATABASE_URL_UNPOOLED: database.url,
        [PASSWORD_VARIABLE]: "",
      });
      expect(run.status, run.stderr).toBe(0);
      expect(run.stdout).toContain(PASSWORD_VARIABLE);
      expect(run.stdout).toContain("Seed finished");
    }
    expect((await demoRows()).length).toBe(0);
  });

  it("fails on preview when the password is missing, names the variable and writes nothing (rule b)", async () => {
    await wipe();
    const before = await snapshotDatabase(database.db);
    for (const value of ["", "   "]) {
      const run = runSeed({
        APP_ENV: "preview",
        DATABASE_URL_UNPOOLED: database.url,
        [PASSWORD_VARIABLE]: value,
      });
      expect(run.status).toBe(1);
      expect(run.stderr).toContain(PASSWORD_VARIABLE);
    }
    expect(await snapshotDatabase(database.db)).toEqual(before);
  });

  /** A real user, made as sign-up makes one, with its own password hash. */
  async function createUser(username: string, email: string): Promise<string> {
    const id = `real-${username}`;
    await database.db.appUser.create({
      data: {
        id,
        name: username,
        email,
        username,
        displayUsername: username,
        accounts: {
          create: {
            id: `acc-${id}`,
            accountId: id,
            providerId: "credential",
            password: "someone-elses-hash",
          },
        },
      },
    });
    return id;
  }

  /** A real user with the account's password, as the rule-d assertions compare it. */
  const realUser = (id: string) =>
    database.db.appUser.findUnique({ where: { id }, include: { accounts: true } });

  it.each([
    [
      "a real user already named demo_one with another email",
      "demo_one",
      "real@example.test",
      "demo2@example.test",
    ],
    [
      "a real user already holding demo2@example.test",
      "somebody",
      "demo2@example.test",
      "demo1@example.test",
    ],
  ])(
    "leaves %s alone, carries on and exits 0 (rule d)",
    async (_name, username, email, seededEmail) => {
      await wipe();
      const id = await createUser(username, email);
      const realBefore = await realUser(id);

      const run = runSeed({
        APP_ENV: "preview",
        DATABASE_URL_UNPOOLED: database.url,
        [PASSWORD_VARIABLE]: generated(),
      });
      expect(run.status, run.stderr).toBe(0);
      expect(run.stdout).toContain("demo account skipped: name or email already in use");
      expect(run.stdout.match(/demo account skipped/g)).toHaveLength(1);

      expect(await realUser(id)).toEqual(realBefore);
      // The other demo account was still seeded, and nothing else was.
      const users = await database.db.appUser.findMany({
        select: { id: true, email: true },
        orderBy: { email: "asc" },
      });
      expect(users.map((user) => user.email).sort()).toEqual([email, seededEmail].sort());
    },
  );

  it("holds only made-up data on example.test (D-005)", async () => {
    await wipe();
    expect(
      runSeed({
        APP_ENV: "ci",
        DATABASE_URL_UNPOOLED: database.url,
        [PASSWORD_VARIABLE]: generated(),
      }).status,
    ).toBe(0);
    const emails = await database.db.appUser.findMany({ select: { email: true } });
    for (const { email } of emails) expect(email.endsWith("@example.test")).toBe(true);
  });

  // QLT-02: two seeds on an empty database both see no demo account and both insert. The unique index
  // refuses the second; the seed must then take the "already there" path, not fail the build. The
  // rival seed wins the race while this one is hashing (the step between its lookup and its insert).
  it("survives another seed creating a demo account between its lookup and its insert (QLT-02)", async () => {
    await wipe();
    const password = generated();
    const { db } = database;
    const actual = await vi.importActual<typeof ArgonCoreModule>(
      "../../src/server/auth/argon2-core",
    );
    let raced = false;
    vi.mocked(argonCore.hashPassword).mockImplementationOnce(async (plain) => {
      raced = true;
      const hash = await actual.hashPassword(plain);
      await db.appUser.create({
        data: {
          id: "rival",
          name: "demo_one",
          email: "demo1@example.test",
          username: "demo_one",
          displayUsername: "demo_one",
          emailVerified: true,
          accounts: {
            create: {
              id: "rival-account",
              accountId: "rival",
              providerId: "credential",
              password: hash,
            },
          },
        },
      });
      return hash;
    });

    await expect(seedDemoAccounts(db, password)).resolves.toBeUndefined();

    expect(raced).toBe(true);
    expect(await db.appUser.count()).toBe(2);
    const rows = await demoRows();
    expect(rows).toHaveLength(2);
    for (const row of rows) await expect(verify(row.password, password)).resolves.toBe(true);
  });
});

// NUT-19 T5 (AC-1 groundwork, architecture section 5.1 rule 2): the demo accounts get an adult
// `profile` row with a constant synthetic date, idempotently, and nobody else's profile is touched.
describe("NUT-19 T5: the demo accounts' profile rows", () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createMigratedDatabase();
  });
  afterAll(async () => {
    await database.drop();
  });

  const env = () => ({
    APP_ENV: "ci",
    DATABASE_URL_UNPOOLED: database.url,
    [PASSWORD_VARIABLE]: generated(),
  });

  /** The demo users' profile rows by User ID; the date comes back as the `YYYY-MM-DD` day. */
  async function demoProfiles() {
    const rows = await database.db.profile.findMany({
      where: { user: { username: { in: ["demo_one", "demo_two"] } } },
      orderBy: { user: { username: "asc" } },
      select: {
        dateOfBirth: true,
        firstName: true,
        onboardingStep: true,
        onboardingCompletedAt: true,
        user: { select: { username: true } },
      },
    });
    return rows.map((row) => ({
      username: row.user.username,
      dateOfBirth: row.dateOfBirth.toISOString().slice(0, 10),
      firstName: row.firstName,
      onboardingStep: row.onboardingStep,
      onboardingCompletedAt: row.onboardingCompletedAt,
    }));
  }

  async function wipe(): Promise<void> {
    await database.db.appUser.deleteMany();
  }

  it("is an adult date that the 18+ rule accepts, written down once in the seed", () => {
    expect(DEMO_DATE_OF_BIRTH).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(isAdult(DEMO_DATE_OF_BIRTH, ADULT_TODAY)).toBe(true);
  });

  it("gives each demo account one profile with the constant date and nothing else set (AC-1)", async () => {
    await wipe();
    const run = runSeed(env());
    expect(run.status, run.stderr).toBe(0);

    expect(await demoProfiles()).toEqual(
      ["demo_one", "demo_two"].map((username) => ({
        username,
        dateOfBirth: DEMO_DATE_OF_BIRTH,
        firstName: null,
        onboardingStep: 0,
        onboardingCompletedAt: null,
      })),
    );
    expect(await database.db.profile.count()).toBe(2);
  });

  it("changes nothing on a second run, row counts and values included", async () => {
    await wipe();
    const same = env();
    expect(runSeed(same).status).toBe(0);
    const first = await snapshotDatabase(database.db);

    const second = runSeed(same);
    expect(second.status, second.stderr).toBe(0);
    expect(await snapshotDatabase(database.db)).toEqual(first);
    expect(first.tables["profile"]?.rows).toBe(2);
  });

  it("adds the row to demo accounts that were seeded before the profile table existed", async () => {
    await wipe();
    const same = env();
    expect(runSeed(same).status).toBe(0);
    await database.db.profile.deleteMany();

    const run = runSeed(same);
    expect(run.status, run.stderr).toBe(0);
    expect((await demoProfiles()).map((row) => row.dateOfBirth)).toEqual([
      DEMO_DATE_OF_BIRTH,
      DEMO_DATE_OF_BIRTH,
    ]);
  });

  it("does not overwrite a profile that already exists", async () => {
    await wipe();
    const same = env();
    expect(runSeed(same).status).toBe(0);
    await database.db.profile.updateMany({
      where: { user: { username: "demo_one" } },
      data: { dateOfBirth: new Date("1985-05-05T00:00:00.000Z"), firstName: "Edited" },
    });

    expect(runSeed(same).status).toBe(0);
    const [one, two] = await demoProfiles();
    expect(one).toMatchObject({ dateOfBirth: "1985-05-05", firstName: "Edited" });
    expect(two).toMatchObject({ dateOfBirth: DEMO_DATE_OF_BIRTH, firstName: null });
  });

  it("gives no profile to a real account that holds a demo name (the account is skipped)", async () => {
    await wipe();
    await database.db.appUser.create({
      data: {
        id: "real-user",
        name: "demo_one",
        email: "real@example.test",
        username: "demo_one",
        displayUsername: "demo_one",
      },
    });

    const run = runSeed(env());
    expect(run.status, run.stderr).toBe(0);
    expect(await database.db.profile.count({ where: { userId: "real-user" } })).toBe(0);
    expect((await demoProfiles()).map((row) => row.username)).toEqual(["demo_two"]);
  });

  it("holds no clock in the seed file: the date is a constant, so no run can change it", () => {
    const source = readFileSync(
      fileURLToPath(new URL("../../prisma/seed/demo-accounts.ts", import.meta.url)),
      "utf8",
    );
    expect(source).not.toMatch(/new Date\(\s*\)|Date\.now|todayInZone/);
  });
});
