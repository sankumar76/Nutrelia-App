import { AsyncLocalStorage } from "node:async_hooks";
import { vi } from "vitest";
import type * as ActionsModule from "../../src/actions/auth";
import type * as ThrottleModule from "../../src/server/services/throttle";
import type * as AuthModule from "../../src/server/auth/auth";
import type * as LoginServiceModule from "../../src/server/services/login-service";
import type * as AuthServiceModule from "../../src/server/services/auth-service";
import type { Prisma } from "../../src/generated/prisma/client";
import messages from "../../src/messages/en.json";
import { createMigratedDatabase, type TestDatabase } from "../integration/setup";
import { ADULT_DATE_OF_BIRTH, ADULT_TODAY } from "./adult-registration";
import { TEST_AUTH_SECRET, TEST_DEV_PAGES_KEY, TEST_RATE_LIMIT_SECRET } from "./auth-secret";

// QA harness for NUT-97 (acceptance level): the REAL Server Actions, services, Better Auth and a real
// migrated PostgreSQL, with only the framework edges stood in for (`next/headers`, `next/navigation`,
// `next-intl/server`). A test file adds the three `vi.mock` lines shown in `docs/07-qa/NUT-97-test-cases.md`
// section 7 (they must sit in the file that uses them) and calls `startQaApp`. The request headers and
// the cookie jar live on `globalThis`, so the mock factories and the test share one instance.

const STATE = Symbol.for("qa.nut97.next-state");
interface NextState {
  headers: Headers;
  jar: Map<string, { value: string; options: Record<string, unknown> }>;
  redirected: string | undefined;
}
/** Request headers per call, so parallel calls with different addresses never see one another's header. */
const HEADER_CONTEXT = Symbol.for("qa.nut97.header-context");
export function headerContext(): AsyncLocalStorage<Headers> {
  const holder = globalThis as unknown as Record<symbol, AsyncLocalStorage<Headers> | undefined>;
  holder[HEADER_CONTEXT] ??= new AsyncLocalStorage<Headers>();
  return holder[HEADER_CONTEXT];
}

export function nextState(): NextState {
  const holder = globalThis as unknown as Record<symbol, NextState | undefined>;
  holder[STATE] ??= { headers: new Headers(), jar: new Map(), redirected: undefined };
  return holder[STATE];
}

/** Factory body for `vi.mock("next/headers", ...)` and `vi.mock("next/headers.js", ...)`. */
export function nextHeadersModule(): {
  headers: () => Promise<Headers>;
  cookies: () => Promise<unknown>;
} {
  return {
    headers: () => Promise.resolve(headerContext().getStore() ?? nextState().headers),
    cookies: () =>
      Promise.resolve({
        set: (name: string, value: string, options: Record<string, unknown> = {}) => {
          nextState().jar.set(name, { value, options });
        },
        get: (name: string) => {
          const entry = nextState().jar.get(name);
          return entry === undefined ? undefined : { name, value: entry.value };
        },
        delete: (name: string) => {
          nextState().jar.set(name, { value: "", options: { maxAge: 0 } });
        },
      }),
  };
}

/** Factory body for `vi.mock("next/navigation", ...)`. */
export function nextNavigationModule(): { redirect: (to: string) => never } {
  return {
    redirect: (to: string) => {
      nextState().redirected = to;
      throw Object.assign(new Error("NEXT_REDIRECT"), { digest: `NEXT_REDIRECT;${to}` });
    },
  };
}

/** Factory body for `vi.mock("next-intl/server", ...)`: reads the committed en.json. */
export function intlServerModule(): {
  getTranslations: (namespace: string) => Promise<(key: string) => string>;
} {
  return {
    getTranslations: (namespace: string) => {
      const lookup = (key: string): string => {
        let node: unknown = messages;
        for (const part of `${namespace}.${key}`.split("."))
          node = (node as Record<string, unknown>)[part];
        return String(node);
      };
      return Promise.resolve(lookup);
    },
  };
}

export const PASSWORD = "Tr0ub4dor&3 horse";
export const WRONG = "Wrong-Pass-97-not-real";

/**
 * What an action call returned: a redirect (a log-in), the success `Result` (a sign-up, which signs
 * nobody in since NUT-117) or the failure `Result`.
 */
export type Called =
  | { redirect: string }
  | { ok: true; data: null }
  | {
      ok: false;
      error: {
        code: string;
        message: string;
        retryAfter?: number;
        reason?: string;
        fieldErrors?: Record<string, string[]>;
      };
    };

export interface QaApp {
  readonly database: TestDatabase;
  readonly db: TestDatabase["db"];
  readonly actions: typeof ActionsModule;
  readonly throttle: typeof ThrottleModule;
  readonly loginService: typeof LoginServiceModule;
  readonly authService: typeof AuthServiceModule;
  readonly getAuth: typeof AuthModule.getAuth;
  /** Log in through the real action; `ip` becomes the `x-forwarded-for` header. */
  login(identifier: string, password: string, ip?: string): Promise<Called>;
  /** Register through the real action. */
  register(
    input: {
      username: string;
      email: string;
      password: string;
      dateOfBirth?: string;
      privacyConsent?: unknown;
    },
    ip?: string,
  ): Promise<Called>;
  /** Creates an account directly through the service (no action), then clears the throttle rows. */
  createAccount(username: string, email: string): Promise<void>;
  /** The id of the account with this User ID. */
  accountId(username: string): Promise<string>;
  /** Ages (moves back) every matching `auth_attempt` row by `seconds`. */
  age(seconds: number, where?: Prisma.AuthAttemptWhereInput): Promise<void>;
  stop(): Promise<void>;
}

export interface QaAppOptions {
  readonly appEnv?: "ci" | "preview" | "local";
  readonly extraEnv?: Readonly<Record<string, string>>;
}

type GlobalWithDb = typeof globalThis & { nutreliaDb?: { $disconnect(): Promise<void> } };

export async function startQaApp(options: QaAppOptions = {}): Promise<QaApp> {
  const database = await createMigratedDatabase();
  vi.stubEnv("APP_ENV", options.appEnv ?? "ci");
  vi.stubEnv("EMAIL_TRANSPORT", "outbox");
  vi.stubEnv("DATABASE_URL", database.url);
  vi.stubEnv("DATABASE_URL_UNPOOLED", database.url);
  vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
  vi.stubEnv("RATE_LIMIT_HMAC_SECRET", TEST_RATE_LIMIT_SECRET);
  // Required on the preview (NUT-98 AC-6); a labelled test constant, never a real key.
  vi.stubEnv("DEV_PAGES_KEY", TEST_DEV_PAGES_KEY);
  for (const [name, value] of Object.entries(options.extraEnv ?? {})) vi.stubEnv(name, value);
  const actions = await import("../../src/actions/auth");
  const throttle = await import("../../src/server/services/throttle");
  const loginService = await import("../../src/server/services/login-service");
  const authService = await import("../../src/server/services/auth-service");
  const { getAuth } = await import("../../src/server/auth/auth");

  const headersFor = (ip: string | undefined): Headers =>
    new Headers(ip === undefined ? {} : { "x-forwarded-for": ip });
  const run = async (work: () => Promise<unknown>): Promise<Called> => {
    nextState().redirected = undefined;
    try {
      return (await work()) as Called;
    } catch (error) {
      if (error instanceof Error && error.message === "NEXT_REDIRECT")
        return { redirect: nextState().redirected ?? "" };
      throw error;
    }
  };

  const app: QaApp = {
    database,
    db: database.db,
    actions,
    throttle,
    loginService,
    authService,
    getAuth,
    login: (identifier, password, ip) => {
      return run(() =>
        headerContext().run(headersFor(ip), () => actions.loginAction({ identifier, password })),
      );
    },
    register: (input, ip) => {
      return run(() =>
        headerContext().run(headersFor(ip), () =>
          actions.registerAction({
            dateOfBirth: ADULT_DATE_OF_BIRTH,
            privacyConsent: true,
            ...input,
          }),
        ),
      );
    },
    async createAccount(username, email) {
      const outcome = await authService.registerUser(
        {
          username,
          email,
          password: PASSWORD,
          dateOfBirth: ADULT_DATE_OF_BIRTH,
          privacyConsent: true,
        },
        ADULT_TODAY,
      );
      if (!outcome.ok) throw new Error(`could not create ${username}: ${outcome.failure}`);
      await database.db.authAttempt.deleteMany();
      await database.db.authSession.deleteMany();
    },
    async accountId(username) {
      const row = await database.db.appUser.findFirstOrThrow({
        where: { username: username.toLowerCase() },
        select: { id: true },
      });
      return row.id;
    },
    async age(seconds, where) {
      const rows = await database.db.authAttempt.findMany({
        ...(where === undefined ? {} : { where }),
        select: { id: true, attemptedAt: true },
      });
      for (const row of rows) {
        await database.db.authAttempt.update({
          where: { id: row.id },
          data: { attemptedAt: new Date(row.attemptedAt.getTime() - seconds * 1000) },
        });
      }
    },
    async stop() {
      const holder = globalThis as GlobalWithDb;
      await holder.nutreliaDb?.$disconnect();
      delete holder.nutreliaDb;
      vi.unstubAllEnvs();
      await database.drop();
    },
  };
  return app;
}
