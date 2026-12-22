import { afterEach, describe, expect, it, vi } from "vitest";
import { EnvValidationError, parseEnv, type EnvSource } from "../../../src/server/config/env";
import {
  TEST_AUTH_SECRET,
  TEST_DEV_PAGES_KEY,
  TEST_RATE_LIMIT_SECRET,
} from "../../support/auth-secret";
import { git, readText } from "./helpers";

const SENTINEL = "SENTINEL_SECRET_7f3a9c";
// The database URLs became required in STORY-01.02 (NUT-12), so every valid source carries them.
const DATABASE_URLS = {
  DATABASE_URL: "postgresql://user:password@localhost:5432/app",
  DATABASE_URL_UNPOOLED: "postgresql://user:password@localhost:5432/app",
} as const;
// BETTER_AUTH_SECRET became required in STORY-02.01 (NUT-17), RATE_LIMIT_HMAC_SECRET in NUT-97.
const AUTH = {
  BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
  RATE_LIMIT_HMAC_SECRET: TEST_RATE_LIMIT_SECRET,
} as const;
const valid: EnvSource = { APP_ENV: "local", EMAIL_TRANSPORT: "outbox", ...DATABASE_URLS, ...AUTH };

function failureOf(source: EnvSource): EnvValidationError {
  try {
    parseEnv(source);
  } catch (error) {
    if (error instanceof EnvValidationError) return error;
    throw error;
  }
  throw new Error("expected parseEnv to throw");
}

/** Every string an operator or log pipeline could see for a thrown error. */
function renderings(error: EnvValidationError): string[] {
  return [
    error.message,
    String(error),
    JSON.stringify(error),
    error.stack ?? "",
    JSON.stringify(
      Object.getOwnPropertyNames(error).map((name) => Reflect.get(error, name) as unknown),
    ),
    JSON.stringify(error.cause ?? null),
  ];
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("AC-6: env validation fails fast and never leaks a value", () => {
  it("AC6-01 a valid source returns the typed object", () => {
    // Since NUT-13 (AC-7) the resend transport also needs its key and sender.
    const resend = {
      RESEND_API_KEY: "FAKE_KEY_NOT_REAL_0000",
      EMAIL_FROM: "Nutrelia <noreply@example.test>",
    };
    expect(
      parseEnv({
        ...valid,
        APP_ENV: "preview",
        EMAIL_TRANSPORT: "resend",
        ...resend,
        DEV_PAGES_KEY: TEST_DEV_PAGES_KEY,
      }),
    ).toEqual({
      APP_ENV: "preview",
      DEV_PAGES_KEY: TEST_DEV_PAGES_KEY,
      EMAIL_TRANSPORT: "resend",
      ...resend,
      ...DATABASE_URLS,
      ...AUTH,
    });
  });

  it.each(["APP_ENV", "EMAIL_TRANSPORT"])("AC6-02 missing %s is named", (name) => {
    const rest = Object.fromEntries(Object.entries(valid).filter(([key]) => key !== name));
    const error = failureOf(rest);
    expect(error.variables).toEqual([name]);
    expect(error.message).toContain(`${name} (missing)`);
  });

  it("AC6-03 several problems are reported together, missing and invalid apart", () => {
    const error = failureOf({
      APP_ENV: "prod",
      DATABASE_URL: "http://example.invalid/db",
      DATABASE_URL_UNPOOLED: DATABASE_URLS.DATABASE_URL_UNPOOLED,
      ...AUTH,
    });
    expect(error.variables).toEqual(["APP_ENV", "EMAIL_TRANSPORT", "DATABASE_URL"]);
    expect(error.message).toContain("APP_ENV (invalid)");
    expect(error.message).toContain("EMAIL_TRANSPORT (missing)");
    expect(error.message).toContain("DATABASE_URL (invalid)");
  });

  it.each([
    ["APP_ENV prod", { ...valid, APP_ENV: "prod" }, "APP_ENV (invalid)"],
    ["APP_ENV upper-case", { ...valid, APP_ENV: "LOCAL" }, "APP_ENV (invalid)"],
    ["EMAIL_TRANSPORT smtp", { ...valid, EMAIL_TRANSPORT: "smtp" }, "EMAIL_TRANSPORT (invalid)"],
    ["DATABASE_URL not a URL", { ...valid, DATABASE_URL: "not-a-url" }, "DATABASE_URL (invalid)"],
    [
      "DATABASE_URL http scheme",
      { ...valid, DATABASE_URL: "http://example.invalid/db" },
      "DATABASE_URL (invalid)",
    ],
    [
      "DATABASE_URL_UNPOOLED mysql scheme",
      { ...valid, DATABASE_URL_UNPOOLED: "mysql://u:p@h/db" },
      "DATABASE_URL_UNPOOLED (invalid)",
    ],
    ["APP_ENV empty string", { ...valid, APP_ENV: "" }, "APP_ENV (missing)"],
    ["APP_ENV whitespace", { ...valid, APP_ENV: "   " }, "APP_ENV (invalid)"],
  ] as const)("AC6-04 malformed value: %s", (_label, source, expected) => {
    expect(failureOf(source).message).toContain(expected);
  });

  it("AC6-04 observation: a whitespace-only value is reported as invalid, not missing", () => {
    // Documented behaviour: only the empty string counts as missing. Either answer names the variable.
    expect(failureOf({ ...valid, APP_ENV: " " }).variables).toContain("APP_ENV");
  });

  it.each([
    ["APP_ENV", { ...valid, APP_ENV: `prod-${SENTINEL}` }],
    ["EMAIL_TRANSPORT", { ...valid, EMAIL_TRANSPORT: `smtp-${SENTINEL}` }],
    ["DATABASE_URL", { ...valid, DATABASE_URL: `not-a-url-${SENTINEL}` }],
    [
      "DATABASE_URL (wrong scheme with password)",
      { ...valid, DATABASE_URL: `mysql://user:${SENTINEL}@host/db` },
    ],
    ["DATABASE_URL_UNPOOLED", { ...valid, DATABASE_URL_UNPOOLED: `http://x:${SENTINEL}@h/d` }],
  ] as const)("AC6-05 sentinel in %s never appears in any rendering of the error", (_n, source) => {
    const logs = [
      vi.spyOn(console, "log").mockImplementation(() => undefined),
      vi.spyOn(console, "error").mockImplementation(() => undefined),
      vi.spyOn(console, "warn").mockImplementation(() => undefined),
      vi.spyOn(process.stdout, "write").mockImplementation(() => true),
      vi.spyOn(process.stderr, "write").mockImplementation(() => true),
    ];
    const error = failureOf(source);
    for (const text of renderings(error)) expect(text).not.toContain(SENTINEL);
    for (const spy of logs) expect(JSON.stringify(spy.mock.calls)).not.toContain(SENTINEL);
  });

  it("AC6-06 a valid secret-looking value is not logged or exposed by a successful parse", () => {
    const spies = [
      vi.spyOn(console, "log").mockImplementation(() => undefined),
      vi.spyOn(console, "info").mockImplementation(() => undefined),
      vi.spyOn(console, "debug").mockImplementation(() => undefined),
    ];
    parseEnv({ ...valid, DATABASE_URL: `postgresql://user:${SENTINEL}@localhost:5432/app` });
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });

  it("AC6-07 variables owned by later stories are ignored when absent, present or malformed", () => {
    const later = {
      PREVIEW_DEMO_PASSWORD: "x",
      RESEND_API_KEY: "x",
      EMAIL_FROM: "not-an-address",
    };
    expect(parseEnv({ ...valid, ...later })).toEqual({
      APP_ENV: "local",
      EMAIL_TRANSPORT: "outbox",
      ...DATABASE_URLS,
      ...AUTH,
    });
  });

  it("AC6-07 the parsed object does not carry unrelated process variables (no accidental exposure)", () => {
    const parsed = parseEnv({ ...valid, PATH: "/bin", SECRET_THING: SENTINEL });
    expect(JSON.stringify(parsed)).not.toContain(SENTINEL);
    expect(Object.keys(parsed).sort()).toEqual([
      "APP_ENV",
      "BETTER_AUTH_SECRET",
      "DATABASE_URL",
      "DATABASE_URL_UNPOOLED",
      "EMAIL_TRANSPORT",
      "RATE_LIMIT_HMAC_SECRET",
    ]);
  });

  it("AC6-12 env.ts is server-only so client bundles cannot include it", () => {
    expect(readText("src/server/config/env.ts").split(/\r?\n/)[0]).toBe('import "server-only";');
  });
});

describe("AC-6: .env.example lists names only and real env files stay out of git", () => {
  // Assertions report counts and line numbers only, never the line content.
  const lines = readText(".env.example").split(/\r?\n/);
  const assignments = lines
    .map((text, index) => ({ text, line: index + 1 }))
    .filter(({ text }) => text.trim() !== "" && !text.trim().startsWith("#"));

  it("AC6-10 every assignment is `NAME=` with an empty value", () => {
    const withValue = assignments.filter(({ text }) => !/^[A-Z][A-Z0-9_]*=$/.test(text.trim()));
    expect(withValue.map(({ line }) => line)).toEqual([]);
  });

  it("AC6-10 the four S1 names from the story are present", () => {
    const names = assignments.map(({ text }) => text.trim().replace(/=$/, ""));
    for (const name of ["DATABASE_URL", "DATABASE_URL_UNPOOLED", "APP_ENV", "EMAIL_TRANSPORT"]) {
      expect(names).toContain(name);
    }
  });

  it("AC6-10 names are unique", () => {
    const names = assignments.map(({ text }) => text.trim());
    expect(new Set(names).size).toBe(names.length);
  });

  it("AC6-11 .env.example is tracked and no other .env* file is tracked", () => {
    const tracked = git("ls-files", ".env*")
      .split("\n")
      .filter((name) => name !== "");
    expect(tracked).toEqual([".env.example"]);
  });

  it("AC6-11 git ignores .env, .env.local and .env.production but not .env.example", () => {
    const ignored = (path: string): boolean => {
      try {
        git("check-ignore", "-q", path);
        return true;
      } catch {
        return false;
      }
    };
    expect(ignored(".env")).toBe(true);
    expect(ignored(".env.local")).toBe(true);
    expect(ignored(".env.production")).toBe(true);
    expect(ignored(".env.example")).toBe(false);
  });
});

describe("AC-6: validation runs at boot through src/instrumentation.ts (QLT-02 guard)", () => {
  it("AC6-08 register() rejects on the node runtime when the environment is invalid, naming the variable", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.stubEnv("APP_ENV", `prod-${SENTINEL}`);
    vi.stubEnv("EMAIL_TRANSPORT", "outbox");
    vi.resetModules();
    // Since QLT-01 register() logs the names and exits instead of rejecting with the error.
    const exit = vi.spyOn(process, "exit").mockImplementation(() => {
      throw new Error("process.exit called");
    });
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { register } = await import("../../../src/instrumentation");
    await expect(register()).rejects.toThrow("process.exit called");
    expect(exit).toHaveBeenCalledWith(1);
    const output = JSON.stringify(logged.mock.calls);
    expect(output).toContain("APP_ENV (invalid)");
    expect(output).not.toContain(SENTINEL);
  });

  it("AC6-08 register() succeeds on the node runtime with a valid environment", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.stubEnv("APP_ENV", "ci");
    vi.stubEnv("EMAIL_TRANSPORT", "outbox");
    vi.stubEnv("DATABASE_URL", DATABASE_URLS.DATABASE_URL);
    vi.stubEnv("DATABASE_URL_UNPOOLED", DATABASE_URLS.DATABASE_URL_UNPOOLED);
    vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
    vi.stubEnv("RATE_LIMIT_HMAC_SECRET", TEST_RATE_LIMIT_SECRET);
    vi.resetModules();
    const { register } = await import("../../../src/instrumentation");
    await expect(register()).resolves.toBeUndefined();
  });

  it("AC6-08 register() does not validate on the edge runtime (env.ts is node-only)", async () => {
    vi.stubEnv("NEXT_RUNTIME", "edge");
    vi.stubEnv("APP_ENV", "invalid");
    vi.resetModules();
    const { register } = await import("../../../src/instrumentation");
    await expect(register()).resolves.toBeUndefined();
  });
});
