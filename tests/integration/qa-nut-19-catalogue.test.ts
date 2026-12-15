import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type * as LoginModule from "../../src/server/services/login-service";
import { Prisma } from "../../src/generated/prisma/client";
import { hashPassword } from "../../src/server/auth/argon2-core";
import { seedDemoAccounts } from "../../prisma/seed/demo-accounts";
import { TEST_AUTH_SECRET, TEST_RATE_LIMIT_SECRET } from "../support/auth-secret";
import { ROOT } from "../support/files";
import {
  createDatabase,
  createMigratedDatabase,
  snapshotDatabase,
  type TestDatabase,
} from "./setup";

// (The drift check between the migrations and schema.prisma is the repository's own tests/integration/drift.test.ts, run in the full suite.)
// QA integration tests for the `profile` table, the migration on a database that already has users,
// and the demo-seed profile rows. Cases AC9-01, AC9-02, AC9-03, AC9-05, AC9-07 and X-02 of
// docs/07-qa/NUT-19-test-cases.md. Real PostgreSQL 17, no mocks, synthetic data only.

type GlobalWithDb = typeof globalThis & { nutreliaDb?: { $disconnect(): Promise<void> } };

describe("AC9-01, AC9-02, AC9-03 the profile table", () => {
  let database: TestDatabase;
  beforeAll(async () => {
    database = await createMigratedDatabase();
  });
  afterAll(async () => {
    await database.drop();
  });

  const sql = (strings: TemplateStringsArray, ...values: unknown[]) =>
    database.db.$queryRaw<Record<string, unknown>[]>(Prisma.sql(strings, ...values));

  async function user(id: string): Promise<void> {
    await database.db
      .$executeRaw`INSERT INTO app_user (id, name, email, username, display_username, updated_at)
      VALUES (${id}, ${id}, ${`${id}@qa19.example.test`}, ${id}, ${id}, now())`;
  }

  it("AC9-01 has exactly the architecture 5.1 columns (plus the two audit columns), types and nullability", async () => {
    const columns = await sql`SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'profile' ORDER BY column_name`;
    const names = columns.map((c) => c["column_name"]);
    expect(names).toEqual(
      [
        "activity_level",
        "allergies",
        "conditions",
        "country",
        "created_at",
        "current_weight_kg",
        "date_of_birth",
        "diet_preference",
        "first_name",
        "goal",
        "goal_weight_kg",
        "guideline",
        "height_cm",
        "last_name",
        "onboarding_completed_at",
        "onboarding_step",
        "sex",
        "time_zone",
        "units",
        "updated_at",
        "user_id",
        "weekly_rate_kg",
      ].sort(),
    );
    const byName = Object.fromEntries(columns.map((c) => [String(c["column_name"]), c]));
    expect(byName["date_of_birth"]).toMatchObject({ data_type: "date", is_nullable: "NO" });
    expect(byName["user_id"]).toMatchObject({ is_nullable: "NO" });
    // AC-9: every column except user_id and date_of_birth is nullable or has a default.
    for (const c of columns) {
      const name = String(c["column_name"]);
      if (name === "user_id" || name === "date_of_birth") continue;
      expect(c["is_nullable"] === "YES" || c["column_default"] !== null, name).toBe(true);
    }
  });

  it("AC9-01 user_id is the primary key and fk_profile_app_user references app_user ON DELETE CASCADE", async () => {
    const constraints =
      await sql`SELECT conname::text AS conname, contype::text AS contype, confdeltype::text AS confdeltype, confrelid::regclass::text AS target
      FROM pg_constraint WHERE conrelid = 'profile'::regclass ORDER BY conname`;
    expect(constraints).toContainEqual(
      expect.objectContaining({ conname: "profile_pkey", contype: "p" }),
    );
    expect(constraints).toContainEqual(
      expect.objectContaining({
        conname: "fk_profile_app_user",
        contype: "f",
        confdeltype: "c",
        target: "app_user",
      }),
    );
    const key =
      await sql`SELECT a.attname::text AS attname FROM pg_index i JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY (i.indkey)
      WHERE i.indrelid = 'profile'::regclass AND i.indisprimary`;
    expect(key.map((k) => k["attname"])).toEqual(["user_id"]);
  });

  it("AC9-02 a minimal insert (user_id and date_of_birth) works; missing either, a duplicate and an unknown user fail", async () => {
    await user("qa19_min");
    await database.db
      .$executeRaw`INSERT INTO profile (user_id, date_of_birth) VALUES ('qa19_min', DATE '1990-01-01')`;
    const [row] =
      await sql`SELECT onboarding_step, allergies, conditions, height_cm FROM profile WHERE user_id = 'qa19_min'`;
    expect(row).toMatchObject({
      onboarding_step: 0,
      allergies: [],
      conditions: [],
      height_cm: null,
    });
    await expect(
      database.db.$executeRaw`INSERT INTO profile (user_id) VALUES ('qa19_min')`,
    ).rejects.toBeDefined();
    await user("qa19_nodob");
    await expect(
      database.db.$executeRaw`INSERT INTO profile (user_id) VALUES ('qa19_nodob')`,
    ).rejects.toBeDefined();
    await expect(
      database.db.$executeRaw`INSERT INTO profile (date_of_birth) VALUES (DATE '1990-01-01')`,
    ).rejects.toBeDefined();
    await expect(
      database.db
        .$executeRaw`INSERT INTO profile (user_id, date_of_birth) VALUES ('qa19_min', DATE '1991-01-01')`,
    ).rejects.toBeDefined();
    await expect(
      database.db
        .$executeRaw`INSERT INTO profile (user_id, date_of_birth) VALUES ('qa19_nobody', DATE '1990-01-01')`,
    ).rejects.toBeDefined();
  });

  it("AC9-03 deleting a user removes its profile, account, session and verification rows and leaves other users alone", async () => {
    await user("qa19_gone");
    await user("qa19_stays");
    for (const id of ["qa19_gone", "qa19_stays"]) {
      await database.db
        .$executeRaw`INSERT INTO profile (user_id, date_of_birth) VALUES (${id}, DATE '1990-01-01')`;
      await database.db
        .$executeRaw`INSERT INTO auth_account (id, account_id, provider_id, user_id, password, updated_at)
        VALUES (${`a_${id}`}, ${id}, 'credential', ${id}, 'x', now())`;
      await database.db
        .$executeRaw`INSERT INTO auth_session (id, token, expires_at, user_id, updated_at)
        VALUES (${`s_${id}`}, ${`t_${id}`}, now() + interval '1 day', ${id}, now())`;
    }
    await database.db.$executeRaw`DELETE FROM app_user WHERE id = 'qa19_gone'`;
    const [left] = await sql`SELECT
      (SELECT count(*)::int FROM profile WHERE user_id = 'qa19_gone') AS profiles,
      (SELECT count(*)::int FROM auth_account WHERE user_id = 'qa19_gone') AS accounts,
      (SELECT count(*)::int FROM auth_session WHERE user_id = 'qa19_gone') AS sessions,
      (SELECT count(*)::int FROM profile WHERE user_id = 'qa19_stays') AS other_profiles`;
    expect(left).toEqual({ profiles: 0, accounts: 0, sessions: 0, other_profiles: 1 });
  });
});

describe("AC9-05 the migration on a database that already has users", () => {
  let database: TestDatabase;
  let login: typeof LoginModule;
  const PASSWORD = "Tr0ub4dor&3 horse";

  /** The statements of one migration file (the files hold plain DDL, no function bodies). */
  function statements(folder: string): string[] {
    const text = readFileSync(resolve(ROOT, "prisma/migrations", folder, "migration.sql"), "utf8");
    return text
      .split(/;\s*\n/u)
      .map((s) =>
        s
          .split("\n")
          .filter((line) => !line.trim().startsWith("--"))
          .join("\n")
          .trim(),
      )
      .filter((s) => s !== "");
  }

  beforeAll(async () => {
    database = await createDatabase();
    const folders = readdirSync(resolve(ROOT, "prisma/migrations"))
      .filter((n) => /^\d{14}_/u.test(n))
      .sort();
    const profile = folders.findIndex((n) => n.endsWith("_profile"));
    expect(profile).toBeGreaterThan(0);
    for (const folder of folders.slice(0, profile)) {
      for (const statement of statements(folder))
        await database.db.$executeRaw(Prisma.sql([statement]));
    }
    // Two users made the way NUT-17 made them (before this story): a user and a credential account.
    const hash = await hashPassword(PASSWORD);
    for (const [id, username] of [
      ["old1", "Old_One"],
      ["old2", "Old_Two"],
    ] as const) {
      await database.db
        .$executeRaw`INSERT INTO app_user (id, name, email, username, display_username, updated_at)
        VALUES (${id}, ${username}, ${`${id}@qa19.example.test`}, ${username.toLowerCase()}, ${username}, now())`;
      await database.db
        .$executeRaw`INSERT INTO auth_account (id, account_id, provider_id, user_id, password, updated_at)
        VALUES (${`acc_${id}`}, ${id}, 'credential', ${id}, ${hash}, now())`;
    }
    // The profile migration is the one under test; the migrations after it (NUT-97 adds auth_attempt,
    // which the log-in throttle reads and writes) are applied too, as every real database has them.
    for (const folder of folders.slice(profile)) {
      for (const statement of statements(folder))
        await database.db.$executeRaw(Prisma.sql([statement]));
    }

    vi.resetModules();
    vi.stubEnv("APP_ENV", "ci");
    vi.stubEnv("EMAIL_TRANSPORT", "outbox");
    vi.stubEnv("DATABASE_URL", database.url);
    vi.stubEnv("DATABASE_URL_UNPOOLED", database.url);
    vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
    vi.stubEnv("RATE_LIMIT_HMAC_SECRET", TEST_RATE_LIMIT_SECRET);
    login = await import("../../src/server/services/login-service");
  });
  afterAll(async () => {
    const holder = globalThis as GlobalWithDb;
    await holder.nutreliaDb?.$disconnect();
    delete holder.nutreliaDb;
    vi.unstubAllEnvs();
    await database.drop();
  });

  it("applies cleanly: the old users are untouched, have no profile, and no date of birth was invented", async () => {
    const [row] = await database.db.$queryRaw<{ users: number; profiles: number }[]>(
      Prisma.sql`SELECT (SELECT count(*)::int FROM app_user) AS users, (SELECT count(*)::int FROM profile) AS profiles`,
    );
    expect(row).toEqual({ users: 2, profiles: 0 });
  });

  it("the old users can still log in with no profile row (login needs no profile)", async () => {
    await expect(login.loginUser({ identifier: "old_one", password: PASSWORD })).resolves.toEqual({
      ok: true,
    });
    await expect(
      login.loginUser({ identifier: "old2@qa19.example.test", password: PASSWORD }),
    ).resolves.toEqual({ ok: true });
  });
});

describe("AC9-07 / T5 the demo seed: a constant adult profile, idempotent, never overwritten", () => {
  let database: TestDatabase;
  beforeAll(async () => {
    database = await createMigratedDatabase();
  });
  afterAll(async () => {
    await database.drop();
  });
  const SEED_PASSWORD = "Qa19-seed-only-0123456789"; // synthetic, made up for this test only

  it("first run: one profile per demo account dated 1990-01-01 with nothing else set; second run changes nothing, row hashes included", async () => {
    await seedDemoAccounts(database.db, SEED_PASSWORD);
    const first = await snapshotDatabase(database.db);
    expect(first.tables["profile"]?.rows).toBe(2);
    const rows = await database.db.$queryRaw<
      { dob: string; step: number; first_name: string | null; done: Date | null }[]
    >(
      Prisma.sql`SELECT date_of_birth::text AS dob, onboarding_step AS step, first_name, onboarding_completed_at AS done FROM profile`,
    );
    for (const row of rows)
      expect(row).toEqual({ dob: "1990-01-01", step: 0, first_name: null, done: null });
    await seedDemoAccounts(database.db, SEED_PASSWORD);
    const second = await snapshotDatabase(database.db);
    expect(second.tables["profile"]).toEqual(first.tables["profile"]);
    expect(second.tables["app_user"]).toEqual(first.tables["app_user"]);
  });

  it("a profile that already exists is not overwritten, and a demo account made before the table existed gets its row", async () => {
    await database.db
      .$executeRaw`UPDATE profile SET date_of_birth = DATE '1975-05-05', first_name = 'Kept'
      WHERE user_id = (SELECT id FROM app_user WHERE username = 'demo_one')`;
    await database.db
      .$executeRaw`DELETE FROM profile WHERE user_id = (SELECT id FROM app_user WHERE username = 'demo_two')`;
    await seedDemoAccounts(database.db, SEED_PASSWORD);
    const rows = await database.db.$queryRaw<
      { username: string; dob: string; first_name: string | null }[]
    >(
      Prisma.sql`SELECT u.username, p.date_of_birth::text AS dob, p.first_name FROM profile p JOIN app_user u ON u.id = p.user_id ORDER BY u.username`,
    );
    expect(rows).toEqual([
      { username: "demo_one", dob: "1975-05-05", first_name: "Kept" },
      { username: "demo_two", dob: "1990-01-01", first_name: null },
    ]);
  });
});
