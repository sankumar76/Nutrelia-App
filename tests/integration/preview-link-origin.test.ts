import type * as ReactModule from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  intlServerModule,
  nextHeadersModule,
  nextNavigationModule,
  nextState,
  PASSWORD,
  startQaApp,
  type QaApp,
} from "../support/qa-app";

// DEF-050 (ADR-002 amendment 2027-01-01, architecture section 8 "Auth base URL and link origin",
// rows I1 to I4): the link mailed from a preview names the preview's own host, never the Production
// alias. Real Server Actions, Better Auth and PostgreSQL; `after()` is a queue the test runs.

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
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof ReactModule>()),
  cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));

const OK = { ok: true, data: null };

// Every `VERCEL_*` variable the code can see, each with its own fake value (architecture section 13,
// "Hosted-only variables").
const WITHOUT_BRANCH = {
  VERCEL: "1",
  VERCEL_ENV: "preview",
  VERCEL_URL: "deploy-p1.example.test",
  VERCEL_PROJECT_PRODUCTION_URL: "prod-p1.example.test",
} as const;
const VERCEL_ENVIRONMENT = {
  ...WITHOUT_BRANCH,
  VERCEL_BRANCH_URL: "branch-p1.example.test",
} as const;

/** The whole link line: `<origin>/verify-email#token=<header>.<payload>.<signature>`. */
const linkLine = (host: string): RegExp =>
  new RegExp(
    `^https://${host.replaceAll(".", "\\.")}/verify-email#token=([\\w-]+\\.[\\w-]+\\.[\\w-]+)$`,
    "m",
  );

let app: QaApp;

async function deliver(): Promise<void> {
  for (const task of tasks.splice(0)) await task();
}

/** Registers a synthetic account (C45) and runs the queued send. */
async function signUp(username: string, ip: string): Promise<string> {
  const email = `${username}@example.test`;
  await expect(app.register({ username, email, password: PASSWORD }, ip)).resolves.toEqual(OK);
  await deliver();
  return email;
}

const mailsTo = (email: string) =>
  app.db.emailOutbox.findMany({ where: { toAddress: email }, orderBy: { createdAt: "asc" } });

/**
 * The token of the outbox row's link, which must be on `host`. None of the `absent` hosts (those
 * not chosen) may appear anywhere in the mail (architecture section 13).
 */
function linkedToken(
  mail: { subject: string; bodyText: string } | undefined,
  host: string,
  absent: readonly string[],
): string {
  const text = `${mail?.subject ?? ""}\n${mail?.bodyText ?? ""}`;
  for (const other of absent) expect(text, `no ${other}`).not.toContain(other);
  const token = linkLine(host).exec(mail?.bodyText ?? "")?.[1];
  expect(token, `a link on ${host}`).toBeDefined();
  return token ?? "";
}

beforeEach(() => {
  tasks.length = 0;
  nextState().headers = new Headers();
  nextState().jar.clear();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("DEF-050 a preview with a branch alias", () => {
  /** The token of a mailed link, which must be on the branch alias and name no other host. */
  const branchToken = (mail: { subject: string; bodyText: string } | undefined): string =>
    linkedToken(mail, VERCEL_ENVIRONMENT.VERCEL_BRANCH_URL, ["prod-p1", "deploy-p1"]);

  // Each row signs up its own account, so no row depends on another or on their order.
  beforeAll(async () => {
    app = await startQaApp({ appEnv: "preview", extraEnv: VERCEL_ENVIRONMENT });
  });
  afterAll(async () => {
    await app.stop();
  });

  it("I1 mails a sign-up link on the branch alias", async () => {
    const email = await signUp("def050_signup", "203.0.113.151");
    const mails = await mailsTo(email);
    expect(mails).toHaveLength(1);
    branchToken(mails[0]);
  });

  it("I2 mails a resent link on the branch alias, with a new token", async () => {
    const email = await signUp("def050_resend", "203.0.113.153");
    const signUpToken = branchToken((await mailsTo(email))[0]);
    vi.useFakeTimers({ toFake: ["Date"] });
    // Another second, so that the new token differs from the first.
    vi.setSystemTime(Date.now() + 2_000);
    nextState().headers = new Headers({ "x-forwarded-for": "203.0.113.153" });
    await expect(app.actions.resendVerificationAction({ email })).resolves.toEqual(OK);
    await deliver();

    const mails = await mailsTo(email);
    expect(mails).toHaveLength(2);
    expect(branchToken(mails[1])).not.toBe(signUpToken);
  });

  it("I3 confirms the address with the token from the first link", async () => {
    const email = await signUp("def050_verify", "203.0.113.154");
    const token = branchToken((await mailsTo(email))[0]);
    await expect(app.actions.verifyEmailAction({ token })).resolves.toEqual(OK);
    const user = await app.db.appUser.findUniqueOrThrow({ where: { email } });
    expect(user.emailVerified).toBe(true);
  });
});

describe("DEF-050 a preview with no branch alias", () => {
  beforeAll(async () => {
    // A new module registry, so `getAuth()` is built again from these variables.
    vi.resetModules();
    vi.stubEnv("VERCEL_BRANCH_URL", undefined);
    app = await startQaApp({ appEnv: "preview", extraEnv: WITHOUT_BRANCH });
  });
  afterAll(async () => {
    await app.stop();
  });

  it("I4 mails a sign-up link on the deployment URL", async () => {
    const email = await signUp("def050_deploy", "203.0.113.152");
    const mails = await mailsTo(email);
    expect(mails).toHaveLength(1);
    linkedToken(mails[0], VERCEL_ENVIRONMENT.VERCEL_URL, ["prod-p1", "branch-p1"]);
  });
});
