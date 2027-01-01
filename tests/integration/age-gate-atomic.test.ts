import { prismaAdapter } from "better-auth/adapters/prisma";
import { betterAuth } from "better-auth";
import { username } from "better-auth/plugins";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Prisma } from "../../src/generated/prisma/client";
import {
  registrationDatabaseHooks,
  runAsAdultRegistration,
  withTransactionScope,
} from "../../src/server/auth/registration";
import { ADULT_CONSENT } from "../support/adult-registration";
import { TEST_AUTH_SECRET } from "../support/auth-secret";
import { createMigratedDatabase, type TestDatabase } from "./setup";

// NUT-19 T3 spike (AC-1, AC-5, AC-9): the profile row is written in the SAME database transaction
// as the user, from a hook that runs before commit. The instance below has the options that matter
// to the transaction (adapter `transaction: true`, the model names, the two hooks) and a cheap
// password hasher; the real instance (src/server/auth/auth.ts) adds the story's hooks the same way.

const TODAY = "2026-12-18";
const ADULT = "1990-01-01";
const PASSWORD = "Tr0ub4dor&3 horse";

let database: TestDatabase;
let auth: ReturnType<typeof createInstance>;
let counter = 0;

function createInstance(db: TestDatabase["db"]) {
  return betterAuth({
    secret: TEST_AUTH_SECRET,
    baseURL: "http://localhost:3100",
    database: prismaAdapter(withTransactionScope(db), {
      provider: "postgresql",
      transaction: true,
    }),
    logger: { disabled: true },
    telemetry: { enabled: false },
    rateLimit: { enabled: false },
    user: { modelName: "appUser" },
    session: { modelName: "authSession" },
    account: { modelName: "authAccount" },
    verification: { modelName: "authVerification" },
    emailAndPassword: {
      enabled: true,
      autoSignIn: true,
      password: {
        hash: (password) => Promise.resolve(`hash:${password}`),
        verify: () => Promise.resolve(true),
      },
    },
    databaseHooks: registrationDatabaseHooks,
    plugins: [username()],
  });
}

function body() {
  counter += 1;
  const id = `spike${String(counter)}`;
  return { name: id, username: id, email: `${id}@example.test`, password: PASSWORD };
}

async function counts() {
  const [row] = await database.db.$queryRaw<
    { users: number; profiles: number; accounts: number; sessions: number }[]
  >(Prisma.sql`SELECT
      (SELECT count(*)::int FROM app_user) AS users,
      (SELECT count(*)::int FROM profile) AS profiles,
      (SELECT count(*)::int FROM auth_account) AS accounts,
      (SELECT count(*)::int FROM auth_session) AS sessions`);
  return row;
}

beforeAll(async () => {
  database = await createMigratedDatabase();
  auth = createInstance(database.db);
});

afterAll(async () => {
  await database.drop();
});

describe("T3 spike: user and profile in one transaction (AC-1, AC-5)", () => {
  it("writes user, account, session and profile together, in one transaction (same xmin)", async () => {
    const data = body();
    await runAsAdultRegistration(ADULT, TODAY, ADULT_CONSENT, () =>
      auth.api.signUpEmail({ body: data }),
    );
    const rows = await database.db.$queryRaw<
      { dob: string; user_xmin: string; profile_xmin: string; account_xmin: string }[]
    >(Prisma.sql`SELECT p.date_of_birth::text AS dob, u.xmin::text AS user_xmin,
                        p.xmin::text AS profile_xmin, a.xmin::text AS account_xmin
                 FROM profile p JOIN app_user u ON u.id = p.user_id
                 JOIN auth_account a ON a.user_id = u.id`);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.dob).toBe(ADULT);
    expect(rows[0]?.profile_xmin).toBe(rows[0]?.user_xmin);
    expect(rows[0]?.account_xmin).toBe(rows[0]?.user_xmin);
    expect(await counts()).toMatchObject({ users: 1, profiles: 1, accounts: 1, sessions: 1 });
  });

  it("a user insert outside a registration context is refused and writes 0 rows", async () => {
    const before = await counts();
    await expect(auth.api.signUpEmail({ body: body() })).rejects.toBeDefined();
    expect(await counts()).toEqual(before);
  });

  it("the context cannot be opened with a minor's date of birth", async () => {
    await expect(
      runAsAdultRegistration("2008-12-19", TODAY, ADULT_CONSENT, () => Promise.resolve()),
    ).rejects.toThrow("registration context refused");
  });

  it("a failure of the profile insert rolls the user, account and session back (0 rows, no orphan)", async () => {
    const before = await counts();
    await database.db
      .$executeRaw`CREATE FUNCTION fail_profile() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'injected'; END $$`;
    await database.db
      .$executeRaw`CREATE TRIGGER fail_profile BEFORE INSERT ON profile FOR EACH ROW EXECUTE FUNCTION fail_profile()`;
    try {
      await expect(
        runAsAdultRegistration(ADULT, TODAY, ADULT_CONSENT, () =>
          auth.api.signUpEmail({ body: body() }),
        ),
      ).rejects.toThrow();
      expect(await counts()).toEqual(before);
    } finally {
      await database.db.$executeRaw`DROP TRIGGER fail_profile ON profile`;
      await database.db.$executeRaw`DROP FUNCTION fail_profile()`;
    }
    // No half state is left behind: the same registration works afterwards.
    await runAsAdultRegistration(ADULT, TODAY, ADULT_CONSENT, () =>
      auth.api.signUpEmail({ body: body() }),
    );
    expect((await counts())?.profiles).toBe((before?.profiles ?? 0) + 1);
  });

  it("a failure after the profile (the session insert) rolls the profile back too", async () => {
    const before = await counts();
    await database.db
      .$executeRaw`CREATE FUNCTION fail_session() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'injected'; END $$`;
    await database.db
      .$executeRaw`CREATE TRIGGER fail_session BEFORE INSERT ON auth_session FOR EACH ROW EXECUTE FUNCTION fail_session()`;
    try {
      await expect(
        runAsAdultRegistration(ADULT, TODAY, ADULT_CONSENT, () =>
          auth.api.signUpEmail({ body: body() }),
        ),
      ).rejects.toThrow();
      expect(await counts()).toEqual(before);
    } finally {
      await database.db.$executeRaw`DROP TRIGGER fail_session ON auth_session`;
      await database.db.$executeRaw`DROP FUNCTION fail_session()`;
    }
  });

  it("the error of a failed profile insert carries no date of birth", async () => {
    await database.db
      .$executeRaw`CREATE FUNCTION fail_profile() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'injected'; END $$`;
    await database.db
      .$executeRaw`CREATE TRIGGER fail_profile BEFORE INSERT ON profile FOR EACH ROW EXECUTE FUNCTION fail_profile()`;
    try {
      const failure: unknown = await runAsAdultRegistration(
        "1987-06-05",
        TODAY,
        ADULT_CONSENT,
        () => auth.api.signUpEmail({ body: body() }),
      ).catch((error: unknown) => error);
      expect(JSON.stringify(failure, Object.getOwnPropertyNames(failure))).not.toMatch(/1987/);
      expect(String(failure)).not.toMatch(/1987/);
    } finally {
      await database.db.$executeRaw`DROP TRIGGER fail_profile ON profile`;
      await database.db.$executeRaw`DROP FUNCTION fail_profile()`;
    }
  });
});

describe("AC-9: the profile table", () => {
  it("accepts a minimal insert and cascades from the user", async () => {
    const data = body();
    await runAsAdultRegistration(ADULT, TODAY, ADULT_CONSENT, () =>
      auth.api.signUpEmail({ body: data }),
    );
    const before = await counts();
    await database.db.$executeRaw(
      Prisma.sql`DELETE FROM app_user WHERE username = ${data.username}`,
    );
    const after = await counts();
    expect(after).toMatchObject({
      users: (before?.users ?? 0) - 1,
      profiles: (before?.profiles ?? 0) - 1,
      accounts: (before?.accounts ?? 0) - 1,
      sessions: (before?.sessions ?? 0) - 1,
    });
  });
});
