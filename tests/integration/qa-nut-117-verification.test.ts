import { createHmac, randomBytes } from "node:crypto";
import type * as ReactModule from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "../../src/generated/prisma/client";
import type * as EmailServiceModule from "../../src/server/services/email";
import type * as GuardsModule from "../../src/server/auth/guards";
import messages from "../../src/messages/en.json";
import { TEST_AUTH_SECRET } from "../support/auth-secret";
import { captureLogs, type Capture } from "../support/qa-logs";
import {
  headerContext,
  intlServerModule,
  nextHeadersModule,
  nextNavigationModule,
  nextState,
  PASSWORD,
  startQaApp,
  type QaApp,
} from "../support/qa-app";

// QA acceptance for NUT-117 (docs/07-qa/NUT-117-test-cases.md), through the real Server Actions,
// Better Auth and PostgreSQL. It adds the cases the developer's email-verification.test.ts does not
// hold: concurrency, hostile input, token forgeries, the other-person session, a database fault and
// the privacy of the throttle rows. `after()` is a queue the test runs. Synthetic data only.

const { tasks, sender } = vi.hoisted(() => ({
  tasks: [] as (() => unknown)[],
  sender: { fail: false, calls: 0 },
}));
vi.mock("next/server", () => ({
  after: (task: () => unknown) => {
    tasks.push(task);
  },
}));
vi.mock("next/headers", () => nextHeadersModule());
vi.mock("next/headers.js", () => nextHeadersModule());
vi.mock("next/navigation", () => nextNavigationModule());
vi.mock("next-intl/server", () => intlServerModule());
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof ReactModule>()),
  cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));
// The real sender, with a switch that makes it answer an error (AC1-11).
vi.mock("../../src/server/services/email", async (importOriginal) => {
  const actual = await importOriginal<typeof EmailServiceModule>();
  return {
    getEmailSender: () => {
      if (!sender.fail) return actual.getEmailSender();
      return {
        send: () => {
          sender.calls += 1;
          return Promise.resolve({ ok: false, error: { code: "INTERNAL", message: "x" } });
        },
      };
    },
  };
});

const errors = messages.Auth.verification.errors;
const register = messages.Auth.register.errors;
const OK = { ok: true, data: null };
const BAD_LINK = { ok: false, error: { code: "VALIDATION", message: errors.badLink } };
const DAY_SECONDS = 86_400;
const HOUR_MS = 3_600_000;

let app: QaApp;
let guards: typeof GuardsModule;
let logs: Capture;
let counter = 0;

interface Person {
  username: string;
  email: string;
  password: string;
  ip: string;
}

function person(): Person {
  counter += 1;
  const id = `q117_${String(counter)}`;
  return {
    username: id,
    email: `${id}@example.test`,
    password: PASSWORD,
    ip: `198.51.100.${String((counter % 250) + 1)}`,
  };
}

async function deliver(): Promise<void> {
  for (const task of tasks.splice(0)) await task();
}

const mailsTo = (email: string) =>
  app.db.emailOutbox.findMany({ where: { toAddress: email }, orderBy: { createdAt: "asc" } });

async function linkFor(email: string): Promise<string> {
  const mail = (await mailsTo(email)).at(-1);
  const link = /(https?:\/\/\S+\/verify-email#token=[\w.-]+)/.exec(mail?.bodyText ?? "")?.[1];
  if (link === undefined) throw new Error("no link was mailed");
  return link;
}

const tokenFor = async (email: string): Promise<string> =>
  (await linkFor(email)).split("#token=")[1] ?? "";

async function signUp(account: Person = person()) {
  const answer = await app.register(account, account.ip);
  await deliver();
  return { ...account, answer };
}

const userOf = (email: string) => app.db.appUser.findUniqueOrThrow({ where: { email } });
const verified = async (email: string): Promise<boolean> => (await userOf(email)).emailVerified;
const rows = async () => ({
  users: await app.db.appUser.count(),
  accounts: await app.db.authAccount.count(),
  profiles: await app.db.profile.count(),
  sessions: await app.db.authSession.count(),
});

async function signInAs(account: { email: string; password: string }): Promise<void> {
  const { headers } = await app.getAuth().api.signInEmail({
    body: { email: account.email, password: account.password },
    returnHeaders: true,
  });
  const cookie = headers
    .getSetCookie()
    .map((line) => line.split(";")[0] ?? "")
    .find((pair) => pair.startsWith("better-auth.session_token="));
  if (cookie === undefined) throw new Error("no session cookie was set");
  nextState().headers = new Headers({ cookie });
}

function resend(email: string, ip: string) {
  nextState().headers = new Headers({ "x-forwarded-for": ip });
  return app.actions.resendVerificationAction({ email });
}

const verify = (token: string) => app.actions.verifyEmailAction({ token });

const b64 = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString("base64url");

/** An HS256 JWT in the library's shape, signed with `secret`. */
function forge(email: string, secret: string, lifetimeSeconds = DAY_SECONDS): string {
  const iat = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "HS256" });
  const body = b64({ email, iat, exp: iat + lifetimeSeconds });
  const signature = createHmac("sha256", secret).update(`${head}.${body}`).digest("base64url");
  return `${head}.${body}.${signature}`;
}

beforeAll(async () => {
  app = await startQaApp();
  guards = await import("../../src/server/auth/guards");
});
afterAll(async () => {
  await app.stop();
});
beforeEach(() => {
  tasks.length = 0;
  sender.fail = false;
  sender.calls = 0;
  nextState().headers = new Headers();
  nextState().jar.clear();
  logs = captureLogs();
});
afterEach(() => {
  vi.useRealTimers();
  logs.restore();
});

describe("AC-1 the uniform sign-up answer", () => {
  it("AC1-02 an existing email with a new User ID writes no user, account, profile or session row and no mail", async () => {
    const first = await signUp();
    const before = await rows();
    const other = { ...person(), email: first.email };
    const answer = await app.register(other, other.ip);
    expect(JSON.stringify(answer)).toBe(JSON.stringify(first.answer));
    expect(answer).toEqual(OK);
    expect(tasks).toHaveLength(0);
    expect(await rows()).toEqual(before);
    expect(await mailsTo(first.email)).toHaveLength(1);
    expect(nextState().jar.size).toBe(0);
  });

  it("AC1-05 the existing email in upper case gets the same answer and no second user", async () => {
    const first = await signUp();
    const before = await rows();
    const other = { ...person(), email: first.email.toUpperCase() };
    await expect(app.register(other, other.ip)).resolves.toEqual(OK);
    expect(tasks).toHaveLength(0);
    expect(await rows()).toEqual(before);
  });

  // A browser strips the spaces of an email field; a direct call with spaces is a plain field error,
  // and it is the same for a new and an existing address.
  it("AC1-05 surrounding spaces are answered the same for a new and an existing address", async () => {
    const first = await signUp();
    const before = await rows();
    const existing = { ...person(), email: `  ${first.email}  ` };
    const fresh = person();
    const forExisting = await app.register(existing, existing.ip);
    const forNew = await app.register({ ...fresh, email: `  ${fresh.email}  ` }, fresh.ip);
    expect(JSON.stringify(forExisting)).toBe(JSON.stringify(forNew));
    expect(await rows()).toEqual(before);
    expect(tasks).toHaveLength(0);
  });

  it("AC1-07 User ID (free, taken) x email (new, existing) never depends on the email", async () => {
    const owner = await signUp();
    const answer = async (username: string, email: string) => {
      const who = person();
      return app.register({ ...who, username, email }, who.ip);
    };
    const freeNew = await answer(person().username, person().email);
    const freeExisting = await answer(person().username, owner.email);
    const takenNew = await answer(owner.username, person().email);
    const takenExisting = await answer(owner.username, owner.email);
    expect(freeNew).toEqual(OK);
    expect(JSON.stringify(freeExisting)).toBe(JSON.stringify(freeNew));
    expect(takenNew).toMatchObject({
      ok: false,
      error: { fieldErrors: { username: [register.usernameTaken] } },
    });
    expect(JSON.stringify(takenExisting)).toBe(JSON.stringify(takenNew));
  });

  it("AC1-08 five concurrent sign-ups of one new email make one user and one mail", async () => {
    const shared = person();
    const attempts = Array.from({ length: 5 }, () => ({ ...person(), email: shared.email }));
    const answers = await Promise.all(attempts.map((who) => app.register(who, who.ip)));
    await deliver();
    expect(await app.db.appUser.count({ where: { email: shared.email } })).toBe(1);
    expect(await mailsTo(shared.email)).toHaveLength(1);
    expect(await app.db.authSession.count({ where: { user: { email: shared.email } } })).toBe(0);
    // Recorded for the report: the distinct answers of the race.
    process.stdout.write(
      `AC1-08 distinct answers: ${[...new Set(answers.map((a) => JSON.stringify(a)))].join(" | ")}\n`,
    );
    expect(answers.filter((a) => JSON.stringify(a) === JSON.stringify(OK)).length).toBeGreaterThan(
      0,
    );
  });

  it("AC1-09 a refused sign-up schedules no mail: under 18, invalid, common password, throttled", async () => {
    const refused = async (patch: Record<string, string>) => {
      const who = person();
      const answer = await app.register({ ...who, ...patch }, who.ip);
      expect(answer).toMatchObject({ ok: false });
      expect(tasks).toHaveLength(0);
      return answer;
    };
    const year = new Date().getUTCFullYear() - 10;
    await refused({ dateOfBirth: `${String(year)}-01-01` });
    await refused({ email: "not-an-email" });
    await refused({ password: "password1" });

    const target = person().email;
    for (let n = 0; n < 5; n += 1) {
      const who = person();
      await app.register({ ...who, email: target }, who.ip);
    }
    tasks.length = 0;
    const last = await refused({ email: target });
    expect(last).toMatchObject({ error: { code: "RATE_LIMITED" } });
  });

  it("AC1-11 a sender that answers an error does not change the sign-up answer", async () => {
    sender.fail = true;
    const account = person();
    await expect(app.register(account, account.ip)).resolves.toEqual(OK);
    await expect(deliver()).resolves.toBeUndefined();
    expect(sender.calls).toBe(1);
    expect(await verified(account.email)).toBe(false);
  });
});

describe("AC-2 the mail", () => {
  it.each([
    ["accepted at +86,399 s", DAY_SECONDS - 1, true],
    ["refused at +86,400 s", DAY_SECONDS, false],
  ])("AC2-02 a link issued on a whole second is %s", async (_name, age, accepted) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const issued = Math.floor(Date.now() / 1000) * 1000;
    vi.setSystemTime(issued);
    const account = await signUp();
    const token = await tokenFor(account.email);
    vi.setSystemTime(issued + age * 1000);
    await expect(verify(token)).resolves.toEqual(accepted ? OK : BAD_LINK);
    expect(await verified(account.email)).toBe(accepted);
  });

  it("AC2-04 the longest address (254 characters, 64 local) gets a token under 2,048 that verifies", async () => {
    const who = person();
    const local = `a${randomBytes(40).toString("hex")}`.slice(0, 64);
    const domain = `${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(48)}.example.test`;
    const email = `${local}@${domain}`;
    expect(email).toHaveLength(254);
    await expect(app.register({ ...who, email }, who.ip)).resolves.toEqual(OK);
    await deliver();
    const token = await tokenFor(email);
    expect(token.length).toBeLessThanOrEqual(2048);
    process.stdout.write(`AC2-04 token length for 254 characters: ${String(token.length)}\n`);
    await expect(verify(token)).resolves.toEqual(OK);
    expect(await verified(email)).toBe(true);
  });

  it("AC2-06 a hostile Host and x-forwarded-host never reach the link origin", async () => {
    const plain = await signUp();
    const origin = new URL(await linkFor(plain.email)).origin;
    const hostile = (ip: string): Headers =>
      new Headers({
        host: "evil.example",
        "x-forwarded-host": "evil.example",
        "x-forwarded-proto": "http",
        origin: "http://evil.example",
        "x-forwarded-for": ip,
      });
    const account = person();
    await headerContext().run(hostile(account.ip), () =>
      app.actions.registerAction({
        username: account.username,
        email: account.email,
        password: account.password,
        dateOfBirth: "1990-01-01",
        privacyConsent: true,
      }),
    );
    await deliver();
    expect(new URL(await linkFor(account.email)).origin).toBe(origin);
    await headerContext().run(hostile(account.ip), () =>
      app.actions.resendVerificationAction({ email: account.email }),
    );
    await deliver();
    expect(await mailsTo(account.email)).toHaveLength(2);
    for (const mail of await mailsTo(account.email)) {
      expect(mail.bodyText).toContain(`${origin}/verify-email#token=`);
      expect(mail.bodyText).not.toContain("evil.example");
    }
  });

  it("AC2-07 and AC2-10 a resend writes no outbox row before its after() task and no auth_verification row", async () => {
    const account = await signUp();
    await app.db.authAttempt.deleteMany();
    await expect(resend(account.email, account.ip)).resolves.toEqual(OK);
    expect(tasks).toHaveLength(1);
    expect(await mailsTo(account.email)).toHaveLength(1);
    await deliver();
    expect(await mailsTo(account.email)).toHaveLength(2);
    await verify(await tokenFor(account.email));
    expect(await app.db.authVerification.count()).toBe(0);
  });

  it("P13-03 the verification mail of a later sign-up purges rows older than 7 days", async () => {
    const old = await signUp();
    await app.db.emailOutbox.updateMany({
      where: { toAddress: old.email },
      data: { createdAt: new Date(Date.now() - 8 * DAY_SECONDS * 1000) },
    });
    const kept = await signUp();
    expect(await mailsTo(old.email)).toHaveLength(0);
    expect(await mailsTo(kept.email)).toHaveLength(1);
  });
});

describe("AC-3 a valid link and the signed-in visitor", () => {
  it("AC3-02 the same person signed in keeps the same session row and gets no new cookie", async () => {
    const account = await signUp();
    await signInAs(account);
    const session = () =>
      app.db.authSession.findMany({ where: { user: { email: account.email } } });
    const before = await session();
    nextState().jar.clear();
    await expect(verify(await tokenFor(account.email))).resolves.toEqual(OK);
    expect(await session()).toEqual(before);
    expect(nextState().jar.size).toBe(0);
    await expect(guards.requireVerifiedUser()).resolves.toMatchObject({ emailVerified: true });
  });

  it("AC3-03 a link opened while signed in as another person verifies only the token's account", async () => {
    const owner = await signUp();
    const viewer = await signUp();
    const token = await tokenFor(owner.email);
    await signInAs(viewer);
    const sessions = () => app.db.authSession.findMany({ orderBy: { id: "asc" } });
    const before = await sessions();
    const viewerBefore = await userOf(viewer.email);
    nextState().jar.clear();
    await expect(verify(token)).resolves.toEqual(OK);
    expect(await verified(owner.email)).toBe(true);
    expect(await userOf(viewer.email)).toEqual(viewerBefore);
    expect(await sessions()).toEqual(before);
    expect(nextState().jar.size).toBe(0);
    await expect(guards.requireVerifiedUser()).rejects.toMatchObject({ code: "EMAIL_UNVERIFIED" });
  });

  it("AC3-15 a database fault is never answered as an expired link and logs no token or address", async () => {
    const account = await signUp();
    const token = await tokenFor(account.email);
    logs.clear();
    await app.db.$executeRaw(Prisma.sql`ALTER TABLE app_user RENAME TO app_user_qa117`);
    let outcome: unknown;
    try {
      outcome = await verify(token).then(
        (result) => result,
        (error: unknown) => ({ thrown: error instanceof Error ? error.message : "unknown" }),
      );
    } finally {
      await app.db.$executeRaw(Prisma.sql`ALTER TABLE app_user_qa117 RENAME TO app_user`);
    }
    process.stdout.write(`AC3-15 outcome: ${JSON.stringify(outcome)}\n`);
    expect(outcome).not.toEqual(BAD_LINK);
    expect(outcome).not.toEqual(OK);
    const written = `${logs.raw.join("\n")}\n${JSON.stringify(outcome)}`;
    expect(written).not.toContain(account.email);
    expect(written).not.toContain(token);
    expect(await verified(account.email)).toBe(false);
    await expect(verify(token)).resolves.toEqual(OK);
  });
});

describe("AC-4, AC-5 expired and forged links", () => {
  it("AC4-03 after a link expired, a new one from resend works", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const issued = Date.now();
    const account = await signUp();
    const old = await tokenFor(account.email);
    vi.setSystemTime(issued + 25 * HOUR_MS);
    await expect(verify(old)).resolves.toEqual(BAD_LINK);
    await app.db.authAttempt.deleteMany();
    await expect(resend(account.email, account.ip)).resolves.toEqual(OK);
    await deliver();
    const fresh = await tokenFor(account.email);
    expect(fresh).not.toBe(old);
    await expect(verify(fresh)).resolves.toEqual(OK);
    expect(await verified(account.email)).toBe(true);
  });

  it("AC5-01 every bad token gets the identical answer, verifies nothing and signs nobody in (AC5-04: logs)", async () => {
    const account = await signUp();
    const victim = await signUp();
    const gone = await signUp();
    const real = await tokenFor(account.email);
    const goneToken = await tokenFor(gone.email);
    await app.db.appUser.delete({ where: { email: gone.email } });
    const [head = "", body = "", signature = ""] = real.split(".");
    const swapped = b64({
      ...(JSON.parse(Buffer.from(body, "base64url").toString()) as object),
      email: victim.email,
    });
    const flipped = `${signature.startsWith("A") ? "B" : "A"}${signature.slice(1)}`;
    const cases: Record<string, string> = {
      malformed: "a.b.c",
      "not three parts": "abc",
      "bad signature": `${head}.${body}.${flipped}`,
      "payload swapped to another email": `${head}.${swapped}.${signature}`,
      "alg none": `${b64({ alg: "none" })}.${body}.${signature}`,
      "wrong secret": forge(account.email, "another-secret-that-is-not-ours-0000000000"),
      "deleted user": goneToken,
      expired: forge(account.email, TEST_AUTH_SECRET, -60),
      "unknown user, good signature": forge("nobody117@example.test", TEST_AUTH_SECRET),
    };
    logs.clear();
    const sessions = await app.db.authSession.count();
    for (const [name, token] of Object.entries(cases)) {
      const answer = await verify(token);
      expect(JSON.stringify(answer), name).toBe(JSON.stringify(BAD_LINK));
    }
    expect(await verified(account.email)).toBe(false);
    expect(await verified(victim.email)).toBe(false);
    expect(await app.db.authSession.count()).toBe(sessions);
    expect(nextState().jar.size).toBe(0);
    const written = logs.raw.join("\n");
    for (const forbidden of [
      "TOKEN_EXPIRED",
      "INVALID_TOKEN",
      "USER_NOT_FOUND",
      account.email,
      victim.email,
      gone.email,
      ...Object.values(cases).filter((token) => token.length > 20),
    ]) {
      expect(written).not.toContain(forbidden);
    }
    // Not vacuous: a token minted the same way with the right secret is accepted.
    await expect(verify(forge(account.email, TEST_AUTH_SECRET))).resolves.toEqual(OK);
    expect(await verified(account.email)).toBe(true);
  });
});

describe("AC-6 resend order and privacy", () => {
  it("AC6-07 an invalid address writes no auth_attempt row and sends nothing", async () => {
    const before = await app.db.authAttempt.count();
    await expect(resend("nope", "203.0.113.71")).resolves.toMatchObject({
      ok: false,
      error: { code: "VALIDATION" },
    });
    expect(await app.db.authAttempt.count()).toBe(before);
    expect(tasks).toHaveLength(0);
  });

  it("AC6-12 VERIFY_RESEND rows hold no raw email, IP or account id", async () => {
    const account = await signUp();
    await app.db.authAttempt.deleteMany();
    const ip = "203.0.113.72";
    await expect(resend(account.email, ip)).resolves.toEqual(OK);
    const stored = await app.db.authAttempt.findMany({ where: { action: "VERIFY_RESEND" } });
    expect(stored.map((row) => row.keyType).toSorted()).toEqual(["EMAIL", "IP"]);
    const text = JSON.stringify(stored, (_key, value: unknown) =>
      typeof value === "bigint" ? String(value) : value,
    );
    for (const raw of [account.email, account.email.split("@")[0] ?? "", ip]) {
      expect(text).not.toContain(raw);
    }
    expect(text).not.toContain((await userOf(account.email)).id);
  });
});
