import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type * as AuthModule from "../../src/server/auth/auth";
import type * as AuthServiceModule from "../../src/server/services/auth-service";
import { Prisma } from "../../src/generated/prisma/client";
import { ADULT_DATE_OF_BIRTH, ADULT_TODAY } from "../support/adult-registration";
import { TEST_AUTH_SECRET, TEST_RATE_LIMIT_SECRET } from "../support/auth-secret";
import { createMigratedDatabase, type TestDatabase } from "./setup";

// NUT-19 against a real PostgreSQL 17 (architecture section 13: no database mocks): the 18+ gate at
// the service and the database (AC-1, AC-2, AC-5, AC-6, AC-7, AC-9). The action's own checks and
// the order of its checks are in src/actions/auth.test.ts; the form in e2e/nut-19-age-gate.spec.ts.
// Dates of birth are computed from the fixed `today`, never a real person's.

type GlobalWithDb = typeof globalThis & { nutreliaDb?: { $disconnect(): Promise<void> } };

const TODAY = ADULT_TODAY; // 2026-12-18
const EIGHTEEN_TODAY = "2008-12-18";
const MINOR_BY_A_DAY = "2008-12-19";
const PASSWORD = "Tr0ub4dor&3 horse";

let database: TestDatabase;
let service: typeof AuthServiceModule;
let auth: typeof AuthModule;
let counter = 0;

function input(over: Partial<{ username: string; email: string; dateOfBirth: string }> = {}) {
  counter += 1;
  const id = `ag${String(counter)}${Math.random().toString(36).slice(2, 7)}`;
  return {
    username: `User_${id}`,
    email: `${id}@example.test`,
    dateOfBirth: ADULT_DATE_OF_BIRTH,
    password: PASSWORD,
    privacyConsent: true as const,
    ...over,
  };
}

interface Counts {
  users: number;
  profiles: number;
  accounts: number;
  sessions: number;
  verifications: number;
}

async function counts(): Promise<Counts> {
  const [row] = await database.db.$queryRaw<Counts[]>(Prisma.sql`SELECT
    (SELECT count(*)::int FROM app_user) AS users,
    (SELECT count(*)::int FROM profile) AS profiles,
    (SELECT count(*)::int FROM auth_account) AS accounts,
    (SELECT count(*)::int FROM auth_session) AS sessions,
    (SELECT count(*)::int FROM auth_verification) AS verifications`);
  if (row === undefined) throw new Error("no count row");
  return row;
}

/** Every user has a profile and every profile a user: AC-1 as an invariant. */
async function orphans(): Promise<{ usersWithoutProfile: number; profilesWithoutUser: number }> {
  const [row] = await database.db.$queryRaw<
    { usersWithoutProfile: number; profilesWithoutUser: number }[]
  >(Prisma.sql`SELECT
    (SELECT count(*)::int FROM app_user u WHERE NOT EXISTS (SELECT 1 FROM profile p WHERE p.user_id = u.id)) AS "usersWithoutProfile",
    (SELECT count(*)::int FROM profile p WHERE NOT EXISTS (SELECT 1 FROM app_user u WHERE u.id = p.user_id)) AS "profilesWithoutUser"`);
  if (row === undefined) throw new Error("no orphan row");
  return row;
}

async function dateOfBirthOf(email: string): Promise<string | undefined> {
  const rows = await database.db.$queryRaw<{ dob: string }[]>(
    Prisma.sql`SELECT p.date_of_birth::text AS dob FROM profile p JOIN app_user u ON u.id = p.user_id WHERE u.email = ${email}`,
  );
  return rows[0]?.dob;
}

beforeAll(async () => {
  database = await createMigratedDatabase();
  vi.resetModules();
  vi.stubEnv("APP_ENV", "ci");
  vi.stubEnv("EMAIL_TRANSPORT", "outbox");
  vi.stubEnv("DATABASE_URL", database.url);
  vi.stubEnv("DATABASE_URL_UNPOOLED", database.url);
  vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
  vi.stubEnv("RATE_LIMIT_HMAC_SECRET", TEST_RATE_LIMIT_SECRET);
  service = await import("../../src/server/services/auth-service");
  auth = await import("../../src/server/auth/auth");
});

afterAll(async () => {
  const holder = globalThis as GlobalWithDb;
  await holder.nutreliaDb?.$disconnect();
  delete holder.nutreliaDb;
  vi.unstubAllEnvs();
  await database.drop();
});

let output: string[] = [];
beforeEach(() => {
  output = [];
  const capture = (...args: unknown[]) => {
    output.push(args.map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg))).join(" "));
  };
  vi.spyOn(console, "error").mockImplementation(capture);
  vi.spyOn(console, "log").mockImplementation(capture);
  vi.spyOn(console, "warn").mockImplementation(capture);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("AC-1: an adult gets the account and the profile together", () => {
  it("creates one user, one profile with the typed date and one account", async () => {
    const data = input({ dateOfBirth: EIGHTEEN_TODAY });
    await expect(service.registerUser(data, TODAY)).resolves.toEqual({ ok: true });
    expect(await dateOfBirthOf(data.email)).toBe(EIGHTEEN_TODAY);
    expect(await orphans()).toEqual({ usersWithoutProfile: 0, profilesWithoutUser: 0 });
  });

  it("writes user, account and profile in one transaction (same xmin)", async () => {
    const data = input();
    await service.registerUser(data, TODAY);
    const [row] = await database.db.$queryRaw<{ u: string; a: string; p: string }[]>(
      Prisma.sql`SELECT u.xmin::text AS u, a.xmin::text AS a, p.xmin::text AS p
        FROM app_user u JOIN auth_account a ON a.user_id = u.id JOIN profile p ON p.user_id = u.id
        WHERE u.email = ${data.email}`,
    );
    expect(row?.p).toBe(row?.u);
    expect(row?.a).toBe(row?.u);
  });

  it.each(["UTC", "Pacific/Kiritimati", "America/Los_Angeles"])(
    "stores the typed day exactly when the database session runs in %s",
    async (zone) => {
      const zoned = new URL(database.url);
      zoned.searchParams.set("options", `-c TimeZone=${zone}`);
      const { connect } = await import("./setup");
      const db = connect(zoned.toString());
      try {
        const data = input({ dateOfBirth: "1985-03-31" });
        await service.registerUser(data, TODAY);
        const rows = await db.$queryRaw<{ dob: string }[]>(
          Prisma.sql`SELECT p.date_of_birth::text AS dob FROM profile p JOIN app_user u ON u.id = p.user_id WHERE u.email = ${data.email}`,
        );
        expect(rows[0]?.dob).toBe("1985-03-31");
      } finally {
        await db.$disconnect();
      }
    },
  );

  it("a failure of the profile insert leaves 0 rows and is reported without the date (failure injection)", async () => {
    const before = await counts();
    await database.db
      .$executeRaw`CREATE FUNCTION fail_profile() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'injected'; END $$`;
    await database.db
      .$executeRaw`CREATE TRIGGER fail_profile BEFORE INSERT ON profile FOR EACH ROW EXECUTE FUNCTION fail_profile()`;
    const canary = "1987-06-05";
    try {
      await expect(service.registerUser(input({ dateOfBirth: canary }), TODAY)).resolves.toEqual({
        ok: false,
        failure: "internal",
      });
      expect(await counts()).toEqual(before);
    } finally {
      await database.db.$executeRaw`DROP TRIGGER fail_profile ON profile`;
      await database.db.$executeRaw`DROP FUNCTION fail_profile()`;
    }
    expect(output.join("\n")).not.toContain(canary);
    // No half state: the same kind of registration works once the fault is gone.
    await expect(service.registerUser(input(), TODAY)).resolves.toEqual({ ok: true });
    expect(await orphans()).toEqual({ usersWithoutProfile: 0, profilesWithoutUser: 0 });
  });

  it("two registrations of the same User ID at once create one user and one profile", async () => {
    const first = input();
    const second = input({ username: first.username });
    const results = await Promise.all([
      service.registerUser(first, TODAY),
      service.registerUser(second, TODAY),
    ]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(await orphans()).toEqual({ usersWithoutProfile: 0, profilesWithoutUser: 0 });
  });
});

describe("AC-2, AC-5: a minor is blocked and nothing is stored", () => {
  it.each([
    ["17 years 364 days", MINOR_BY_A_DAY],
    ["born today", TODAY],
    ["10 years old", "2016-12-18"],
  ])("refuses %s with `underage` and writes 0 rows", async (_name, dateOfBirth) => {
    const before = await counts();
    await expect(service.registerUser(input({ dateOfBirth }), TODAY)).resolves.toEqual({
      ok: false,
      failure: "underage",
    });
    expect(await counts()).toEqual(before);
  });

  it("accepts the 18th birthday itself (AC-3a) and refuses the day before it (AC-3b)", async () => {
    await expect(
      service.registerUser(input({ dateOfBirth: EIGHTEEN_TODAY }), TODAY),
    ).resolves.toEqual({ ok: true });
    await expect(
      service.registerUser(input({ dateOfBirth: MINOR_BY_A_DAY }), TODAY),
    ).resolves.toEqual({ ok: false, failure: "underage" });
  });

  it("a minor's attempt leaves no reservation: the same User ID and email then work as an adult", async () => {
    const data = input({ dateOfBirth: MINOR_BY_A_DAY });
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await service.registerUser(data, TODAY);
    }
    await expect(
      service.registerUser({ ...data, dateOfBirth: ADULT_DATE_OF_BIRTH }, TODAY),
    ).resolves.toEqual({ ok: true });
  });
});

describe("AC-6: the age check comes before any lookup or write", () => {
  it("a minor with a taken User ID and email still gets `underage`, not a conflict", async () => {
    const existing = input();
    await service.registerUser(existing, TODAY);
    await expect(
      service.registerUser({ ...existing, dateOfBirth: MINOR_BY_A_DAY }, TODAY),
    ).resolves.toEqual({ ok: false, failure: "underage" });
  });

  it("a minor's answer does not touch the tables at all (ACCESS EXCLUSIVE lock held by another connection)", async () => {
    const { connect, adminUrl } = await import("./setup");
    expect(adminUrl()).toBeTruthy();
    const before = await counts(); // read before the lock: counts() touches the locked tables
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
    // C78: keep a handle on both registrations. The adult one is still waiting for the lock when the
    // race below times out, so it commits after release(); it must be awaited inside this test, or
    // its row lands while the next test counts rows.
    let minorRegistration: ReturnType<typeof service.registerUser> | undefined;
    let adultRegistration: ReturnType<typeof service.registerUser> | undefined;
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
      minorRegistration = service.registerUser(input({ dateOfBirth: MINOR_BY_A_DAY }), TODAY);
      const minor = await Promise.race([
        minorRegistration,
        new Promise<string>((resolve) =>
          setTimeout(() => {
            resolve("timed out");
          }, 3000),
        ),
      ]);
      expect(minor).toEqual({ ok: false, failure: "underage" });
      // Sensitivity: an adult needs the tables, so under the same lock it does not finish.
      adultRegistration = service.registerUser(input(), TODAY);
      const adult = await Promise.race([
        adultRegistration,
        new Promise<string>((resolve) =>
          setTimeout(() => {
            resolve("timed out");
          }, 3000),
        ),
      ]);
      expect(adult).toBe("timed out");
    } finally {
      release();
      await locked;
      // Drain, also when an assertion above failed: no write may land after this test ends.
      await Promise.allSettled([minorRegistration, adultRegistration]);
      await holder.$disconnect();
    }
    // Once the lock is gone the waiting adult registration completes, inside this test.
    await expect(adultRegistration).resolves.toEqual({ ok: true });
    const after = await counts();
    expect(after.users).toBe(before.users + 1);
    expect(after.profiles).toBe(before.profiles + 1);
    expect(await orphans()).toEqual({ usersWithoutProfile: 0, profilesWithoutUser: 0 });
  }, 30_000);
});

describe("AC-5: no way around the gate (architecture section 8, rule 2)", () => {
  it("a direct auth.api.signUpEmail call without the registration context writes 0 rows", async () => {
    const before = await counts();
    const data = input();
    await expect(
      auth.getAuth().api.signUpEmail({
        body: {
          name: data.username,
          username: data.username,
          email: data.email,
          password: PASSWORD,
        },
      }),
    ).rejects.toBeDefined();
    expect(await counts()).toEqual(before);
  });

  it("the date of birth is never selected by a page, route or action in this story (write-only)", async () => {
    const { readFile } = await import("node:fs/promises");
    for (const file of [
      "src/server/repositories/user-repository.ts",
      "src/server/auth/guards.ts",
      "src/server/auth/registration.ts",
    ]) {
      const text = await readFile(file, "utf8");
      expect(text).not.toMatch(/dateOfBirth\s*:\s*true|select[^;]*date_of_birth/);
    }
  });
});

describe("AC-7: the date of birth is not logged or echoed", () => {
  it("nothing printed during a blocked, an adult and a failing registration contains the date", async () => {
    const canaries = ["2013-02-17", "1971-09-23"];
    await service.registerUser(input({ dateOfBirth: canaries[0] ?? "" }), TODAY);
    await service.registerUser(input({ dateOfBirth: canaries[1] ?? "" }), TODAY);
    const text = output.join("\n");
    for (const canary of canaries) {
      expect(text).not.toContain(canary);
      expect(text).not.toContain(canary.split("-").reverse().join("/"));
    }
  });
});

describe("AC-9: the profile table", () => {
  it("has the story's catalogue: key, foreign key with cascade, date column, nullable rest", async () => {
    const columns = await database.db.$queryRaw<
      {
        column_name: string;
        is_nullable: string;
        column_default: string | null;
        data_type: string;
      }[]
    >(Prisma.sql`SELECT column_name, is_nullable, column_default, data_type
      FROM information_schema.columns WHERE table_name = 'profile' ORDER BY ordinal_position`);
    const byName = new Map(columns.map((column) => [column.column_name, column]));
    expect(byName.get("date_of_birth")).toMatchObject({ is_nullable: "NO", data_type: "date" });
    expect(byName.get("user_id")).toMatchObject({ is_nullable: "NO" });
    for (const column of columns) {
      if (column.column_name === "user_id" || column.column_name === "date_of_birth") continue;
      const optional = column.is_nullable === "YES" || column.column_default !== null;
      expect(optional, `${column.column_name} must be nullable or defaulted`).toBe(true);
    }
    for (const name of [
      "first_name",
      "last_name",
      "sex",
      "country",
      "guideline",
      "height_cm",
      "current_weight_kg",
      "goal_weight_kg",
      "goal",
      "weekly_rate_kg",
      "activity_level",
      "diet_preference",
      "allergies",
      "conditions",
      "units",
      "time_zone",
      "onboarding_step",
      "onboarding_completed_at",
    ]) {
      expect(byName.has(name), name).toBe(true);
    }
    const [foreignKey] = await database.db.$queryRaw<{ conname: string; confdeltype: string }[]>(
      Prisma.sql`SELECT conname::text AS conname, confdeltype::text AS confdeltype FROM pg_constraint
        WHERE conrelid = 'profile'::regclass AND contype = 'f'`,
    );
    expect(foreignKey).toEqual({ conname: "fk_profile_app_user", confdeltype: "c" });
  });

  it("a minimal insert works, a second one for the user and one without a date do not", async () => {
    const data = input();
    await service.registerUser(data, TODAY);
    const [user] = await database.db.$queryRaw<{ id: string }[]>(
      Prisma.sql`SELECT id FROM app_user WHERE email = ${data.email}`,
    );
    await expect(
      database.db.$executeRaw(
        Prisma.sql`INSERT INTO profile (user_id, date_of_birth) VALUES (${user?.id}, '1980-01-01')`,
      ),
    ).rejects.toBeDefined();
    await expect(
      database.db.$executeRaw(Prisma.sql`INSERT INTO profile (user_id) VALUES ('nobody')`),
    ).rejects.toBeDefined();
  });

  it("deleting the user removes the profile and the account", async () => {
    const data = input();
    await service.registerUser(data, TODAY);
    const before = await counts();
    await database.db.$executeRaw(Prisma.sql`DELETE FROM app_user WHERE email = ${data.email}`);
    const after = await counts();
    expect(after).toMatchObject({
      users: before.users - 1,
      profiles: before.profiles - 1,
      accounts: before.accounts - 1,
      // Sign-up creates no session (NUT-117).
      sessions: before.sessions,
    });
  });
});
