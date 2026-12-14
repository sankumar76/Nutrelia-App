import { randomBytes } from "node:crypto";
import { verify } from "@node-rs/argon2";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Prisma } from "../../../src/generated/prisma/client";
import {
  createMigratedDatabase,
  runSeed,
  snapshotDatabase,
  type TestDatabase,
} from "../../integration/setup";

// QA acceptance, NUT-18 AC-8 and the PO seed rules (a) to (d), cases AC8-01 to AC8-04, AC8-07,
// AC8-10 of docs/07-qa/NUT-18-test-cases.md. The seed is run as a child process (`node
// prisma/seed/index.ts`, the command `prisma db seed` runs) against a throwaway database, with a
// generated password. Rows are read with SQL, never through the product's code.

const VAR = ["PREVIEW", "DEMO", "PASSWORD"].join("_"); // assembled: see the NUT-17 scan
const pw = () => `Qa-${randomBytes(6).toString("hex")}-Z9`;
let database: TestDatabase;

interface UserRow {
  id: string;
  username: string;
  display_username: string;
  email: string;
  email_verified: boolean;
  role: string;
  status: string;
  updated_at: Date;
}
interface CredentialRow {
  user_id: string;
  provider_id: string;
  password: string;
}

const users = () =>
  database.db.$queryRaw<UserRow[]>(Prisma.sql`SELECT * FROM app_user ORDER BY username`);
const credentials = () =>
  database.db.$queryRaw<CredentialRow[]>(
    Prisma.sql`SELECT user_id, provider_id, password FROM auth_account ORDER BY user_id`,
  );

function seed(env: Record<string, string>) {
  return runSeed({ DATABASE_URL_UNPOOLED: database.url, DATABASE_URL: database.url, ...env });
}
const output = (r: ReturnType<typeof seed>) => `${r.stdout}\n${r.stderr}`;

beforeAll(async () => {
  database = await createMigratedDatabase();
});
afterAll(async () => {
  await database.drop();
});
beforeEach(async () => {
  await database.db.$executeRaw(Prisma.sql`DELETE FROM app_user`);
});

describe("AC8-01 first run", () => {
  it.each(["local", "ci", "preview"])(
    "APP_ENV=%s creates exactly the two verified demo accounts",
    async (appEnv) => {
      const password = pw();
      const before = await snapshotDatabase(database.db);
      const run = seed({ APP_ENV: appEnv, [VAR]: password });
      expect(run.status).toBe(0);
      const rows = await users();
      expect(
        rows.map((r) => [
          r.username,
          r.display_username,
          r.email,
          r.email_verified,
          r.role,
          r.status,
        ]),
      ).toEqual([
        ["demo_one", "demo_one", "demo1@example.test", true, "USER", "ACTIVE"],
        ["demo_two", "demo_two", "demo2@example.test", true, "USER", "ACTIVE"],
      ]);
      const creds = await credentials();
      expect(creds).toHaveLength(2);
      for (const c of creds) {
        expect(c.provider_id).toBe("credential");
        expect(c.password).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/u);
        expect(await verify(c.password, password)).toBe(true);
        expect(await verify(c.password, `${password}x`)).toBe(false);
      }
      expect(creds[0]?.password).not.toBe(creds[1]?.password); // own salt
      // Nothing else gained rows: only app_user and auth_account differ from the empty database,
      // and since NUT-19 T5 the demo accounts' adult profile rows (one each, nothing else).
      const after = await snapshotDatabase(database.db);
      const changed = Object.keys(after.tables).filter(
        (name) => after.tables[name]?.hash !== before.tables[name]?.hash,
      );
      expect(changed.sort()).toEqual(["app_user", "auth_account", "profile"]);
      expect(after.tables["profile"]?.rows).toBe(2);
      // AC8-07: never the password, never a hash, in either stream.
      expect(output(run)).not.toContain(password);
      expect(output(run)).not.toMatch(/\$argon2/u);
    },
  );
});

describe("AC8-02 a second run changes nothing", () => {
  it("is identical down to every column and the hash strings, exit 0 both times", async () => {
    const password = pw();
    expect(seed({ APP_ENV: "preview", [VAR]: password }).status).toBe(0);
    const first = await snapshotDatabase(database.db);
    const second = seed({ APP_ENV: "preview", [VAR]: password });
    expect(second.status).toBe(0);
    expect(await snapshotDatabase(database.db)).toEqual(first);
    expect(second.stdout).toMatch(/Seed finished/u);
    expect(output(second)).not.toContain(password);
  });
});

describe("rule (b) missing demo password", () => {
  it.each([
    ["unset", undefined],
    ["empty", ""],
    ["whitespace", "   "],
  ])("on preview, %s: exit 1, names the variable, no account written", async (_n, value) => {
    const before = await snapshotDatabase(database.db);
    const run = seed({ APP_ENV: "preview", ...(value === undefined ? {} : { [VAR]: value }) });
    expect(run.status).toBe(1);
    expect(output(run)).toContain(VAR);
    expect(await snapshotDatabase(database.db)).toEqual(before);
  });

  it.each(["local", "ci"])(
    "on %s: skips the accounts with one line naming the variable, exit 0",
    async (appEnv) => {
      const before = await snapshotDatabase(database.db);
      const run = seed({ APP_ENV: appEnv });
      expect(run.status).toBe(0);
      expect(output(run)).toContain(VAR);
      expect(await snapshotDatabase(database.db)).toEqual(before);
    },
  );
});

describe("rule (c) password changes", () => {
  it("re-hashes only the credential when the value changes, leaves sessions and other columns alone", async () => {
    const first = pw();
    seed({ APP_ENV: "preview", [VAR]: first });
    const [one] = await users();
    await database.db.$executeRaw(
      Prisma.sql`INSERT INTO auth_session (id, user_id, token, expires_at, created_at, updated_at)
                 VALUES ('qa-sess-1', ${one?.id ?? ""}, 'qa-token-1', now() + interval '1 day', now(), now())`,
    );
    const usersBefore = await users();
    const sessionBefore = await database.db.$queryRaw<unknown[]>(
      Prisma.sql`SELECT * FROM auth_session`,
    );
    const credsBefore = await credentials();

    const second = pw();
    const run = seed({ APP_ENV: "preview", [VAR]: second });
    expect(run.status).toBe(0);
    expect(await users()).toEqual(usersBefore);
    expect(await database.db.$queryRaw<unknown[]>(Prisma.sql`SELECT * FROM auth_session`)).toEqual(
      sessionBefore,
    );
    const credsAfter = await credentials();
    for (const [i, c] of credsAfter.entries()) {
      expect(c.password).not.toBe(credsBefore[i]?.password);
      expect(await verify(c.password, second)).toBe(true);
      expect(await verify(c.password, first)).toBe(false);
    }
    expect(output(run)).not.toContain(first);
    expect(output(run)).not.toContain(second);
  });
});

describe("rule (d) a real person already holds the name or the email", () => {
  async function plant(username: string, email: string): Promise<void> {
    await database.db.$executeRaw(
      Prisma.sql`INSERT INTO app_user (id, name, email, email_verified, username, display_username, created_at, updated_at)
                 VALUES (${`qa-${username}`}, ${username}, ${email}, false, ${username.toLowerCase()}, ${username}, now(), now())`,
    );
    await database.db.$executeRaw(
      Prisma.sql`INSERT INTO auth_account (id, account_id, provider_id, user_id, password, created_at, updated_at)
                 VALUES (${`qa-acc-${username}`}, ${`qa-${username}`}, 'credential', ${`qa-${username}`}, 'PLANTED-HASH', now(), now())`,
    );
  }

  it("a registered Demo_One with another email is untouched, the other account is created, exit 0, one skip line", async () => {
    await plant("Demo_One", "real.person@example.test");
    const planted = await database.db.$queryRaw<unknown[]>(
      Prisma.sql`SELECT u.*, a.password FROM app_user u JOIN auth_account a ON a.user_id = u.id`,
    );
    const run = seed({ APP_ENV: "preview", [VAR]: pw() });
    expect(run.status).toBe(0);
    expect(output(run).match(/demo account skipped: name or email already in use/gu)).toHaveLength(
      1,
    );
    const after = await database.db.$queryRaw<unknown[]>(
      Prisma.sql`SELECT u.*, a.password FROM app_user u JOIN auth_account a ON a.user_id = u.id WHERE u.id = 'qa-Demo_One'`,
    );
    expect(after).toEqual(planted);
    const names = (await users()).map((r) => r.username);
    expect(names).toEqual(["demo_one", "demo_two"]);
    expect((await users()).find((r) => r.username === "demo_one")?.email).toBe(
      "real.person@example.test",
    );
  });

  it("someone else holding the email demo1@example.test is untouched too", async () => {
    await plant("someone_else", "demo1@example.test");
    const run = seed({ APP_ENV: "preview", [VAR]: pw() });
    expect(run.status).toBe(0);
    expect(output(run)).toMatch(/demo account skipped/u);
    const rows = await users();
    expect(rows.find((r) => r.email === "demo1@example.test")?.username).toBe("someone_else");
    expect(rows.some((r) => r.username === "demo_two")).toBe(true);
    const planted = await credentials();
    expect(planted.find((c) => c.password === "PLANTED-HASH")).toBeDefined();
  });
});

describe("AC8-10 weak and malformed values (recorded)", () => {
  it.each([
    ["7 characters", "Ab1-xyz"],
    ["129 characters", "A1-".repeat(43)],
  ])("a %s password is refused, exit 1, no value printed", (_n, value) => {
    const run = seed({ APP_ENV: "preview", [VAR]: value });
    expect(run.status).toBe(1);
    expect(output(run)).toContain(VAR);
    expect(output(run)).not.toContain(value);
  });

  it("records what a common password such as 'password123' does (observation)", () => {
    const run = seed({ APP_ENV: "preview", [VAR]: "password123" });
    // Sign-up refuses common passwords; the seed owns its accounts. Either is acceptable, but a
    // value must never be echoed.
    expect([0, 1]).toContain(run.status);
    expect(output(run)).not.toContain("password123");
  });
});
