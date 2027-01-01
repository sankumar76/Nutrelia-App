import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type * as ActionsModule from "../../src/actions/auth";
import { CONSENT_VERSION } from "../../src/config/consent";
import { Prisma } from "../../src/generated/prisma/client";
import messages from "../../src/messages/en.json";
import { TEST_AUTH_SECRET, TEST_RATE_LIMIT_SECRET } from "../support/auth-secret";
import { createMigratedDatabase, snapshotDatabase, type TestDatabase } from "./setup";

// NUT-119 AC-4 and AC-5 through the real `registerAction`, service, Better Auth and PostgreSQL
// (architecture section 13: no database mocks): the consent is recorded with its version in the
// sign-up transaction, and a refused sign-up writes nothing. Synthetic data only.

// The verification mail leaves through `after()` (NUT-117); there is no request here, so the tasks
// are queued, and a queue that stays empty shows that no mail was going to be sent.
const { mailTasks } = vi.hoisted(() => ({ mailTasks: [] as (() => unknown)[] }));
vi.mock("next/server", () => ({
  after: (task: () => unknown) => {
    mailTasks.push(task);
  },
}));
vi.mock("next-intl/server", async () => (await import("../support/intl")).intlServerMock());
vi.mock("next/headers", () => ({ headers: () => Promise.resolve(new Headers()) }));
vi.mock("../../src/server/rate-limit/request-ip", () => ({
  readClientIp: () => Promise.resolve(undefined),
}));

type GlobalWithDb = typeof globalThis & { nutreliaDb?: { $disconnect(): Promise<void> } };
const errors = messages.Auth.register.errors;
// Only `Date` is faked: 06:00 UTC on 18 Dec 2026 is 11:30 IST the same day.
const NOW = "2026-12-18T06:00:00.000Z";

let database: TestDatabase;
let actions: typeof ActionsModule;
let counter = 0;
let output: string[] = [];

function form(over: Record<string, unknown> = {}) {
  counter += 1;
  const id = `c119_${String(counter)}`;
  return {
    username: id,
    email: `${id}@example.test`,
    dateOfBirth: "1990-01-01",
    password: "Tr0ub4dor&3 horse",
    privacyConsent: true,
    ...over,
  };
}

const submit = (input: unknown) => actions.registerAction(input);
/** The answer to every accepted sign-up: it signs nobody in (NUT-117). */
const ACCEPTED = { ok: true, data: null };

async function consentOf(email: string) {
  return database.db.appUser.findUnique({
    where: { email },
    select: { consentVersion: true, consentAt: true, disclaimerAt: true },
  });
}

const tables = async () => (await snapshotDatabase(database.db)).tables;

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
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(NOW));
  output = [];
  mailTasks.length = 0;
  const capture = (...args: unknown[]) => {
    output.push(args.map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg))).join(" "));
  };
  for (const method of ["error", "log", "warn", "info"] as const)
    vi.spyOn(console, method).mockImplementation(capture);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("AC-5: a successful sign-up records the consent", () => {
  it("stores the consent version and the instant of acceptance, and no disclaimer", async () => {
    const data = form();
    await expect(submit(data)).resolves.toEqual(ACCEPTED);
    expect(await consentOf(data.email)).toEqual({
      consentVersion: CONSENT_VERSION,
      consentAt: new Date(NOW),
      disclaimerAt: null,
    });
  });

  it("writes it in the same transaction as the user, the account and the profile", async () => {
    const data = form();
    await submit(data);
    const [row] = await database.db.$queryRaw<{ u: string; a: string; p: string }[]>(
      Prisma.sql`SELECT u.xmin::text AS u, a.xmin::text AS a, p.xmin::text AS p
        FROM app_user u JOIN auth_account a ON a.user_id = u.id JOIN profile p ON p.user_id = u.id
        WHERE u.email = ${data.email}`,
    );
    expect(row?.a).toBe(row?.u);
    expect(row?.p).toBe(row?.u);
  });

  it("creates no account at all when the consent cannot be written", async () => {
    await database.db.$executeRaw`CREATE FUNCTION refuse_consent() RETURNS trigger
      LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'synthetic consent failure'; END $$`;
    await database.db.$executeRaw`CREATE TRIGGER refuse_consent BEFORE INSERT OR UPDATE ON app_user
      FOR EACH ROW WHEN (NEW.consent_version IS NOT NULL) EXECUTE FUNCTION refuse_consent()`;
    try {
      const data = form();
      await expect(submit(data)).resolves.toMatchObject({
        ok: false,
        error: { code: "INTERNAL" },
      });
      expect(await consentOf(data.email)).toBeNull();
      expect(await database.db.profile.count({ where: { user: { email: data.email } } })).toBe(0);
      expect(mailTasks).toEqual([]);
    } finally {
      await database.db.$executeRaw`DROP TRIGGER refuse_consent ON app_user`;
      await database.db.$executeRaw`DROP FUNCTION refuse_consent()`;
    }
  });
});

describe("AC-4 and AC-2: a refused sign-up writes nothing", () => {
  it.each([
    ["missing", undefined],
    ["false", false],
    ['the string "true"', "true"],
    ["the number 1", 1],
    ["null", null],
  ])(
    "with the consent %s: no user, session, mail or date of birth",
    async (_name, privacyConsent) => {
      const before = await tables();
      // A missing box is a missing key, not a key holding `undefined`.
      const data: Record<string, unknown> = form({ privacyConsent });
      const input = Object.fromEntries(
        Object.entries(data).filter(([, value]) => value !== undefined),
      );
      await expect(submit(input)).resolves.toEqual({
        ok: false,
        error: {
          code: "VALIDATION",
          message: errors.validation,
          fieldErrors: { privacyConsent: [errors.consentUnticked] },
        },
      });
      expect(await tables()).toEqual(before);
      expect(mailTasks).toEqual([]);
    },
  );

  it("the 18+ block stores nothing and logs nothing, with the consent ticked", async () => {
    const before = await tables();
    await expect(submit(form({ dateOfBirth: "2015-05-05" }))).resolves.toEqual({
      ok: false,
      error: { code: "VALIDATION", message: errors.underAge, reason: "UNDERAGE" },
    });
    expect(await tables()).toEqual(before);
    expect(mailTasks).toEqual([]);
    expect(output).toEqual([]);
  });

  it("a taken User ID records no consent and leaves the first account's record as it was", async () => {
    const first = form();
    await submit(first);
    const recorded = await consentOf(first.email);
    vi.setSystemTime(new Date("2026-12-18T07:00:00.000Z"));
    const second = form({ username: first.username });
    await expect(submit(second)).resolves.toMatchObject({ ok: false });
    expect(await consentOf(second.email)).toBeNull();
    expect(await consentOf(first.email)).toEqual(recorded);
  });

  it("an existing email gets the uniform answer and its consent record stays as it was (NUT-117)", async () => {
    const first = form();
    await submit(first);
    const recorded = await consentOf(first.email);
    vi.setSystemTime(new Date("2026-12-18T07:00:00.000Z"));
    await expect(submit(form({ email: first.email }))).resolves.toEqual(ACCEPTED);
    expect(await consentOf(first.email)).toEqual(recorded);
  });
});
