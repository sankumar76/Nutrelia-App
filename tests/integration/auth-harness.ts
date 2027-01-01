import { vi } from "vitest";
import type * as AuthServiceModule from "../../src/server/services/auth-service";
import type * as LoginServiceModule from "../../src/server/services/login-service";
import { ADULT_DATE_OF_BIRTH, ADULT_TODAY } from "../support/adult-registration";
import {
  TEST_AUTH_SECRET,
  TEST_DEV_PAGES_KEY,
  TEST_RATE_LIMIT_SECRET,
} from "../support/auth-secret";
import { createMigratedDatabase, type TestDatabase } from "./setup";

// The set-up the NUT-18 integration tests share: a throwaway migrated PostgreSQL database and the
// real services (Better Auth, Argon2, the real tables) pointed at it. A test file adds its own
// `vi.mock` calls (they must sit in the file that uses them) before calling `startAuthHarness`.

type AuthService = typeof AuthServiceModule;
type LoginService = typeof LoginServiceModule;
type GlobalWithDb = typeof globalThis & { nutreliaDb?: { $disconnect(): Promise<void> } };

export const PASSWORD = "Tr0ub4dor&3 horse";
export const USERNAME = "SanKumar";
export const EMAIL = "qa@example.test";
export const INVALID = { ok: false, failure: "invalid_credentials" } as const;

export interface AuthHarness {
  readonly database: TestDatabase;
  /**
   * Registers an adult who agrees to the privacy notice: the harness adds the date of birth, the
   * consent and the fixed server date (NUT-19, NUT-119). The optional `client` is the address the
   * throttle sees (NUT-97); without it there is none.
   */
  readonly register: (
    input: Omit<Parameters<AuthService["registerUser"]>[0], "dateOfBirth" | "privacyConsent">,
    client?: Parameters<AuthService["registerUser"]>[2],
  ) => ReturnType<AuthService["registerUser"]>;
  readonly login: LoginService["loginUser"];
  readonly logout: LoginService["logoutUser"];
  /** Disconnects the services' client and drops the database. */
  stop(): Promise<void>;
}

export interface HarnessOptions {
  /** `preview` switches on the hosted daily sign-up cap (NUT-97 AC-12); the default is `ci`. */
  readonly appEnv?: "ci" | "preview";
}

/** Migrates a database, points the services at it and registers the two users the tests share. */
export async function startAuthHarness(options: HarnessOptions = {}): Promise<AuthHarness> {
  const database = await createMigratedDatabase();
  vi.resetModules();
  vi.stubEnv("APP_ENV", options.appEnv ?? "ci");
  vi.stubEnv("EMAIL_TRANSPORT", "outbox");
  vi.stubEnv("DATABASE_URL", database.url);
  vi.stubEnv("DATABASE_URL_UNPOOLED", database.url);
  vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
  vi.stubEnv("RATE_LIMIT_HMAC_SECRET", TEST_RATE_LIMIT_SECRET);
  // Required on the preview (NUT-98 AC-6); a labelled test constant, never a real key.
  vi.stubEnv("DEV_PAGES_KEY", TEST_DEV_PAGES_KEY);
  const { registerUser } = await import("../../src/server/services/auth-service");
  const register: AuthHarness["register"] = (input, client) =>
    registerUser(
      { ...input, dateOfBirth: ADULT_DATE_OF_BIRTH, privacyConsent: true },
      ADULT_TODAY,
      client,
    );
  const { loginUser: login, logoutUser: logout } =
    await import("../../src/server/services/login-service");

  await register({ username: USERNAME, email: EMAIL, password: PASSWORD });
  await register({ username: "Other_User", email: "other@example.test", password: PASSWORD });
  // The set-up users are not part of any throttle test: start from an empty table.
  await database.db.authAttempt.deleteMany();

  return {
    database,
    register,
    login,
    logout,
    async stop() {
      const holder = globalThis as GlobalWithDb;
      await holder.nutreliaDb?.$disconnect();
      delete holder.nutreliaDb;
      vi.unstubAllEnvs();
      await database.drop();
    },
  };
}
