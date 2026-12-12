import { randomBytes } from "node:crypto";
import { verify } from "@node-rs/argon2";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resolveDemoPassword } from "../../prisma/seed/demo-accounts";
import { Prisma } from "../../src/generated/prisma/client";
import { createMigratedDatabase, runSeed, snapshotDatabase, type TestDatabase } from "./setup";

// NUT-18 AC-8 and the PO seed rules a to d (comment 14728): the demo accounts, against a real
// PostgreSQL 17. The seed runs as a child process, as `prisma db seed` runs it. Passwords are
// generated for each run; none is written down.

const PASSWORD_VARIABLE = "PREVIEW_DEMO_PASSWORD";
const generated = () => `Dm-${randomBytes(9).toString("hex")}`;

interface DemoRow {
  username: string;
  display_username: string;
  email: string;
  email_verified: boolean;
  role: string;
  status: string;
  password: string;
  provider_id: string;
  account_id: string;
  id: string;
}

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
    expect(resolveDemoPassword({ [PASSWORD_VARIABLE]: " abc-12345 " }, "ci")).toEqual({
      kind: "use",
      password: " abc-12345 ",
    });
  });

  it.each(["short1", "x".repeat(129)])(
    "fails on a value that no one could log in with, naming only the variable",
    (value) => {
      const result = resolveDemoPassword({ [PASSWORD_VARIABLE]: value }, "local");
      expect(result.kind).toBe("fail");
      if (result.kind === "fail") {
        expect(result.message).toContain(PASSWORD_VARIABLE);
        expect(result.message).not.toContain(value);
      }
    },
  );
});

describe("AC-8: the demo accounts", () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createMigratedDatabase();
  });
  afterAll(async () => {
    await database.drop();
  });

  const demoRows = () =>
    database.db.$queryRaw<DemoRow[]>(Prisma.sql`
      SELECT u.id, u.username, u.display_username, u.email, u.email_verified, u.role::text AS role,
             u.status::text AS status, a.password, a.provider_id, a.account_id
      FROM app_user u JOIN auth_account a ON a.user_id = u.id
      WHERE u.username IN ('demo_one', 'demo_two') ORDER BY u.username`);

  async function wipe(): Promise<void> {
    await database.db.$executeRaw(Prisma.sql`DELETE FROM app_user`);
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
      expect(rows.map((row) => [row.username, row.display_username, row.email])).toEqual([
        ["demo_one", "demo_one", "demo1@example.test"],
        ["demo_two", "demo_two", "demo2@example.test"],
      ]);
      for (const row of rows) {
        // Rule a: verified, a seed-only exception to the sign-up default.
        expect(row).toMatchObject({
          email_verified: true,
          role: "USER",
          status: "ACTIVE",
          provider_id: "credential",
        });
        expect(row.account_id).toBe(row.id);
        expect(row.password.startsWith("$argon2id$v=19$m=19456,t=2,p=1$")).toBe(true);
        // Checked with the library itself, not the module under test.
        await expect(verify(row.password, password)).resolves.toBe(true);
      }
      expect(rows[0]?.password).not.toBe(rows[1]?.password);
      const total = await database.db.$queryRaw<{ n: number }[]>(
        Prisma.sql`SELECT (SELECT count(*) FROM app_user)::int AS n`,
      );
      expect(total[0]?.n).toBe(2);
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
    await database.db.$executeRaw(Prisma.sql`
      INSERT INTO auth_session (id, token, expires_at, user_id, updated_at)
      VALUES ('s-1', 'tok-1', now() + interval '1 day', ${one?.id}, now())`);
    const userBefore = await database.db.$queryRaw<unknown[]>(
      Prisma.sql`SELECT * FROM app_user ORDER BY id`,
    );
    const sessionBefore = await database.db.$queryRaw<unknown[]>(
      Prisma.sql`SELECT * FROM auth_session`,
    );

    const run = runSeed({ ...base, [PASSWORD_VARIABLE]: second });
    expect(run.status, run.stderr).toBe(0);

    const after = await demoRows();
    for (const row of after) {
      await expect(verify(row.password, second)).resolves.toBe(true);
      await expect(verify(row.password, first)).resolves.toBe(false);
    }
    expect(
      await database.db.$queryRaw<unknown[]>(Prisma.sql`SELECT * FROM app_user ORDER BY id`),
    ).toEqual(userBefore);
    expect(await database.db.$queryRaw<unknown[]>(Prisma.sql`SELECT * FROM auth_session`)).toEqual(
      sessionBefore,
    );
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
    await database.db.$executeRaw(Prisma.sql`
      INSERT INTO app_user (id, name, email, email_verified, username, display_username, updated_at)
      VALUES (${id}, ${username}, ${email}, false, ${username}, ${username}, now())`);
    await database.db.$executeRaw(Prisma.sql`
      INSERT INTO auth_account (id, account_id, provider_id, user_id, password, updated_at)
      VALUES (${`acc-${id}`}, ${id}, 'credential', ${id}, 'someone-elses-hash', now())`);
    return id;
  }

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
      const realBefore = await database.db.$queryRaw<unknown[]>(
        Prisma.sql`SELECT u.*, a.password FROM app_user u JOIN auth_account a ON a.user_id = u.id WHERE u.id = ${id}`,
      );

      const run = runSeed({
        APP_ENV: "preview",
        DATABASE_URL_UNPOOLED: database.url,
        [PASSWORD_VARIABLE]: generated(),
      });
      expect(run.status, run.stderr).toBe(0);
      expect(run.stdout).toContain("demo account skipped: name or email already in use");
      expect(run.stdout.match(/demo account skipped/g)).toHaveLength(1);

      expect(
        await database.db.$queryRaw<unknown[]>(
          Prisma.sql`SELECT u.*, a.password FROM app_user u JOIN auth_account a ON a.user_id = u.id WHERE u.id = ${id}`,
        ),
      ).toEqual(realBefore);
      // The other demo account was still seeded, and nothing else was.
      const users = await database.db.$queryRaw<{ id: string; email: string }[]>(
        Prisma.sql`SELECT id, email FROM app_user ORDER BY email`,
      );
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
    const emails = await database.db.$queryRaw<{ email: string }[]>(
      Prisma.sql`SELECT email FROM app_user`,
    );
    for (const { email } of emails) expect(email.endsWith("@example.test")).toBe(true);
  });
});
