import type * as ReactModule from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword } from "../../src/server/auth/argon2";
import type * as Argon2Module from "../../src/server/auth/argon2";
import type * as GuardsModule from "../../src/server/auth/guards";
import messages from "../../src/messages/en.json";
import { captureLogs, type Capture } from "../support/qa-logs";
import {
  intlServerModule,
  nextHeadersModule,
  nextNavigationModule,
  nextState,
  PASSWORD,
  startQaApp,
  type QaApp,
} from "../support/qa-app";

// NUT-117 (AUTH-03) through the real Server Actions, Better Auth and PostgreSQL: the uniform sign-up
// answer, the 24-hour link, verification, resend and the unverified guard. `after()` is replaced by
// a queue the test runs, so a "sent" mail is a row of the test mailbox.

const { tasks } = vi.hoisted(() => ({ tasks: [] as (() => unknown)[] }));
vi.mock("next/server", () => ({
  after: (task: () => unknown) => {
    tasks.push(task);
  },
}));
vi.mock("next/headers", () => nextHeadersModule());
vi.mock("next/headers.js", () => nextHeadersModule());
vi.mock("next/navigation", () => nextNavigationModule());
vi.mock("next-intl/server", () => intlServerModule());
// The real hasher, watched.
vi.mock("../../src/server/auth/argon2", async (importOriginal) => {
  const actual = await importOriginal<typeof Argon2Module>();
  return { ...actual, hashPassword: vi.fn(actual.hashPassword) };
});
// Without a request there is no per-request cache to share: run the function every time.
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof ReactModule>()),
  cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));

const errors = messages.Auth.verification.errors;
const OK = { ok: true, data: null };
const BAD_LINK = { ok: false, error: { code: "VALIDATION", message: errors.badLink } };
const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;

let app: QaApp;
let guards: typeof GuardsModule;
let logs: Capture;
let counter = 0;

/** A new synthetic person and documentation address per call, so no throttle key trips. */
function person(): { username: string; email: string; password: string; ip: string } {
  counter += 1;
  const id = `v117_${String(counter)}`;
  return {
    username: id,
    email: `${id}@example.test`,
    password: PASSWORD,
    ip: `198.51.100.${String(counter % 250)}`,
  };
}

/** Runs the tasks queued by `after()`, as Next does once the response has gone out. */
async function deliver(): Promise<void> {
  for (const task of tasks.splice(0)) await task();
}

const mailsTo = (email: string) =>
  app.db.emailOutbox.findMany({ where: { toAddress: email }, orderBy: { createdAt: "asc" } });

/** The token of the newest link mailed to `email`. */
async function tokenFor(email: string): Promise<string> {
  const mail = (await mailsTo(email)).at(-1);
  const token = /\/verify-email#token=([\w.-]+)/.exec(mail?.bodyText ?? "")?.[1];
  if (token === undefined) throw new Error("no link was mailed");
  return token;
}

async function signUp() {
  const account = person();
  const answer = await app.register(account, account.ip);
  await deliver();
  return { ...account, answer };
}

const verified = async (email: string): Promise<boolean> =>
  (await app.db.appUser.findUniqueOrThrow({ where: { email } })).emailVerified;

/** Signs in for real and puts the session cookie on the next request. */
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

beforeAll(async () => {
  app = await startQaApp();
  guards = await import("../../src/server/auth/guards");
});
afterAll(async () => {
  await app.stop();
});
beforeEach(() => {
  tasks.length = 0;
  nextState().headers = new Headers();
  nextState().jar.clear();
  logs = captureLogs();
});
afterEach(() => {
  vi.useRealTimers();
  logs.restore();
});

describe("AC-1 the uniform sign-up answer", () => {
  it("creates an unverified account, no session and no cookie, and schedules exactly one mail", async () => {
    const account = person();
    const answer = await app.register(account, account.ip);
    expect(answer).toEqual(OK);
    expect(tasks).toHaveLength(1);
    expect(await mailsTo(account.email)).toHaveLength(0);
    await deliver();
    expect(await mailsTo(account.email)).toHaveLength(1);
    expect(await verified(account.email)).toBe(false);
    expect(await app.db.authSession.count()).toBe(0);
    expect(nextState().jar.size).toBe(0);
  });

  // The same work on both paths, so the time of the answer does not tell them apart (NUT-17 SEC-05).
  it("hashes the password once for a new address and once for an existing one", async () => {
    vi.mocked(hashPassword).mockClear();
    const first = await signUp();
    expect(hashPassword).toHaveBeenCalledTimes(1);
    await app.register({ ...person(), email: first.email }, "203.0.113.21");
    expect(hashPassword).toHaveBeenCalledTimes(2);
  });

  it("answers an existing email with the same bytes, writes no second user and sends nothing", async () => {
    const first = await signUp();
    const users = await app.db.appUser.count();
    const again = await app.register({ ...person(), email: first.email }, "203.0.113.20");
    expect(JSON.stringify(again)).toBe(JSON.stringify(first.answer));
    expect(tasks).toHaveLength(0);
    expect(await app.db.appUser.count()).toBe(users);
    expect(await mailsTo(first.email)).toHaveLength(1);
    expect(nextState().jar.size).toBe(0);
  });
});

describe("AC-2, AC-3 a valid link", () => {
  it("verifies once, stays confirmed on a second use, signs nobody in and writes no verification row", async () => {
    const account = await signUp();
    const token = await tokenFor(account.email);
    await expect(app.actions.verifyEmailAction({ token })).resolves.toEqual(OK);
    expect(await verified(account.email)).toBe(true);
    await expect(app.actions.verifyEmailAction({ token })).resolves.toEqual(OK);
    expect(await app.db.authSession.count({ where: { user: { email: account.email } } })).toBe(0);
    expect(nextState().jar.size).toBe(0);
    expect(await app.db.authVerification.count()).toBe(0);
  });

  it("writes neither the token nor the address to any log line", async () => {
    const account = await signUp();
    const token = await tokenFor(account.email);
    await app.actions.verifyEmailAction({ token: `${token}x` });
    await app.actions.verifyEmailAction({ token });
    const written = logs.raw.join("\n");
    expect(written).not.toContain(account.email);
    for (const part of token.split(".")) expect(written).not.toContain(part);
  });

  it.each([
    ["accepted at 23 h 59 min", 24 * HOUR_MS - MINUTE_MS, true],
    ["refused at 24 h 01 min", 24 * HOUR_MS + MINUTE_MS, false],
  ])("is %s", async (_name, age, accepted) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const issued = Date.now();
    const account = await signUp();
    const token = await tokenFor(account.email);
    vi.setSystemTime(issued + age);
    await expect(app.actions.verifyEmailAction({ token })).resolves.toEqual(
      accepted ? OK : BAD_LINK,
    );
    expect(await verified(account.email)).toBe(accepted);
  });
});

describe("AC-4, AC-5 a bad link", () => {
  it("answers tampered and unknown-user tokens like an expired one and verifies nothing", async () => {
    const account = await signUp();
    const token = await tokenFor(account.email);
    const tampered = `${token.slice(0, -2)}${token.endsWith("AA") ? "BB" : "AA"}`;
    await expect(app.actions.verifyEmailAction({ token: tampered })).resolves.toEqual(BAD_LINK);
    await expect(app.actions.verifyEmailAction({ token: "a.b.c" })).resolves.toEqual(BAD_LINK);
    expect(await verified(account.email)).toBe(false);

    await app.db.appUser.delete({ where: { email: account.email } });
    await expect(app.actions.verifyEmailAction({ token })).resolves.toEqual(BAD_LINK);
  });
});

describe("AC-6 resend", () => {
  const resend = (email: string, ip: string) => {
    nextState().headers = new Headers({ "x-forwarded-for": ip });
    return app.actions.resendVerificationAction({ email });
  };

  it("is refused inside 60 s with retryAfter 60, sends again after it, and old links keep working", async () => {
    const account = await signUp();
    const firstToken = await tokenFor(account.email);
    vi.useFakeTimers({ toFake: ["Date"] });
    // Another second, so that the new token differs from the first.
    vi.setSystemTime(Date.now() + 2_000);

    await expect(resend(account.email, account.ip)).resolves.toEqual(OK);
    await deliver();
    await expect(resend(account.email, account.ip)).resolves.toEqual({
      ok: false,
      error: { code: "RATE_LIMITED", message: errors.rateLimited, retryAfter: 60 },
    });
    expect(tasks).toHaveLength(0);

    await app.age(61, { action: "VERIFY_RESEND" });
    vi.setSystemTime(Date.now() + 2_000);
    await expect(resend(account.email, account.ip)).resolves.toEqual(OK);
    await deliver();

    expect(await mailsTo(account.email)).toHaveLength(3);
    expect(await tokenFor(account.email)).not.toBe(firstToken);
    await expect(app.actions.verifyEmailAction({ token: firstToken })).resolves.toEqual(OK);
    expect(await verified(account.email)).toBe(true);
  });

  it("answers an unknown and an already verified address the same way and sends nothing", async () => {
    const account = await signUp();
    await app.db.appUser.update({ where: { email: account.email }, data: { emailVerified: true } });
    await expect(resend(account.email, "203.0.113.31")).resolves.toEqual(OK);
    await expect(resend("nobody@example.test", "203.0.113.32")).resolves.toEqual(OK);
    expect(tasks).toHaveLength(0);
  });

  it("counts the submitted address in any letter case, keyed by no account id", async () => {
    const account = await signUp();
    await expect(resend(account.email.toUpperCase(), "203.0.113.33")).resolves.toEqual(OK);
    await expect(resend(account.email, "203.0.113.34")).resolves.toMatchObject({
      error: { code: "RATE_LIMITED" },
    });
  });

  it("sends a signed-in unverified person their own link, whatever address is posted (AC-10)", async () => {
    const account = await signUp();
    const other = await signUp();
    await app.db.authAttempt.deleteMany();
    await signInAs(account);
    await expect(app.actions.resendVerificationAction({ email: other.email })).resolves.toEqual(OK);
    await deliver();
    expect(await mailsTo(account.email)).toHaveLength(2);
    expect(await mailsTo(other.email)).toHaveLength(1);
  });
});

describe("AC-7 an unverified account that signed in", () => {
  it("has a session and is refused diary writes until the link is used", async () => {
    const account = await signUp();
    await signInAs(account);
    await expect(guards.requireActionUser()).resolves.toMatchObject({ emailVerified: false });
    await expect(guards.requireVerifiedUser()).rejects.toMatchObject({
      code: "EMAIL_UNVERIFIED",
      message: errors.emailUnverified,
    });

    await app.actions.verifyEmailAction({ token: await tokenFor(account.email) });
    await expect(guards.requireVerifiedUser()).resolves.toMatchObject({ emailVerified: true });
  });
});
