import { describe, expect, it } from "vitest";
import {
  TEST_AUTH_SECRET,
  TEST_DEV_PAGES_KEY,
  TEST_RATE_LIMIT_SECRET,
} from "../../../tests/support/auth-secret";
import { EnvValidationError, parseEnv } from "./env";
import { devPagesGateConfig, isVercelDeployment } from "./env-schema";

const databaseUrls = {
  DATABASE_URL: "postgresql://user:password@localhost:5432/app",
  DATABASE_URL_UNPOOLED: "postgresql://user:password@localhost:5432/app",
} as const;
const valid = {
  APP_ENV: "local",
  EMAIL_TRANSPORT: "outbox",
  ...databaseUrls,
  BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
  RATE_LIMIT_HMAC_SECRET: TEST_RATE_LIMIT_SECRET,
} as const;

/** Exactly 32 characters with 16 different ones: the shortest value a secret check must accept. */
const VARIED_32 = "0123456789abcdef0123456789abcdef";

function failureOf(source: Record<string, string | undefined>): EnvValidationError {
  try {
    parseEnv(source);
  } catch (error) {
    if (error instanceof EnvValidationError) return error;
    throw error;
  }
  throw new Error("expected parseEnv to throw");
}

describe("env (AC-6)", () => {
  it("accepts the required variables and ignores later-story variables", () => {
    expect(parseEnv({ ...valid, RESEND_API_KEY: "x", EMAIL_FROM: "not-an-address" })).toEqual(
      valid,
    );
  });

  it("accepts postgres and postgresql database URLs, including Neon-style parameters", () => {
    const env = parseEnv({
      ...valid,
      DATABASE_URL:
        "postgresql://user:pw@host-pooler.example.test/app?sslmode=require&channel_binding=require",
      DATABASE_URL_UNPOOLED: "postgres://user:p%40ss@localhost:5432/app",
    });
    expect(env.DATABASE_URL).toContain("-pooler");
    expect(env.DATABASE_URL_UNPOOLED).toBe("postgres://user:p%40ss@localhost:5432/app");
  });

  it("names every missing variable, the database URLs included (NUT-12)", () => {
    const error = failureOf({});
    expect(error.variables).toEqual([
      "APP_ENV",
      "EMAIL_TRANSPORT",
      "DATABASE_URL",
      "DATABASE_URL_UNPOOLED",
      "BETTER_AUTH_SECRET",
      "RATE_LIMIT_HMAC_SECRET",
    ]);
    expect(error.message).toContain("APP_ENV (missing)");
    expect(error.message).toContain("EMAIL_TRANSPORT (missing)");
    expect(error.message).toContain("DATABASE_URL (missing)");
    expect(error.message).toContain("DATABASE_URL_UNPOOLED (missing)");
    expect(error.message).toContain("BETTER_AUTH_SECRET (missing)");
    expect(error.message).toContain("RATE_LIMIT_HMAC_SECRET (missing)");
  });

  it.each(["local", "ci", "preview"])(
    "requires RATE_LIMIT_HMAC_SECRET on every environment, APP_ENV %s (NUT-97 AC-18 b)",
    (appEnv) => {
      const without = Object.fromEntries(
        Object.entries(valid).filter(([name]) => name !== "RATE_LIMIT_HMAC_SECRET"),
      );
      // The preview also needs its `/dev/*` key (NUT-98); give it one so only the secret is missing.
      const extra = appEnv === "preview" ? { DEV_PAGES_KEY: TEST_DEV_PAGES_KEY } : {};
      const error = failureOf({ ...without, ...extra, APP_ENV: appEnv });
      expect(error.variables).toEqual(["RATE_LIMIT_HMAC_SECRET"]);
      expect(error.message).toContain("RATE_LIMIT_HMAC_SECRET (missing)");
    },
  );

  it("requires RATE_LIMIT_HMAC_SECRET to be at least 32 characters, without echoing it (AC-18 b)", () => {
    const short = "short-hmac-VALUE-123";
    const error = failureOf({ ...valid, RATE_LIMIT_HMAC_SECRET: short });
    expect(error.variables).toEqual(["RATE_LIMIT_HMAC_SECRET"]);
    expect(error.message).toContain("RATE_LIMIT_HMAC_SECRET (invalid)");
    expect(error.message).not.toContain(short);
    expect(
      parseEnv({ ...valid, RATE_LIMIT_HMAC_SECRET: VARIED_32 }).RATE_LIMIT_HMAC_SECRET,
    ).toHaveLength(32);
  });

  it.each(["RATE_LIMIT_HMAC_SECRET", "BETTER_AUTH_SECRET"] as const)(
    "refuses a blank or trivially weak %s, naming the variable and never the value (SEC-02)",
    (name) => {
      const weak = [
        " ".repeat(40),
        ["x", " ".repeat(40), "y"].join(""),
        "a".repeat(40),
        "ab".repeat(20),
        "abcdefg".repeat(6),
      ];
      for (const value of weak) {
        const error = failureOf({ ...valid, [name]: value });
        expect(error.variables).toEqual([name]);
        expect(error.message).toContain(`${name} (invalid)`);
        if (value.trim() !== "") expect(error.message).not.toContain(value);
      }
    },
  );

  it("counts the length after trimming, and accepts a secret with eight different characters (SEC-02)", () => {
    expect(() => parseEnv({ ...valid, RATE_LIMIT_HMAC_SECRET: ` ${VARIED_32} ` })).not.toThrow();
    expect(() =>
      parseEnv({ ...valid, RATE_LIMIT_HMAC_SECRET: "abcdefgh".repeat(4) }),
    ).not.toThrow();
  });

  it("refuses RATE_LIMIT_HMAC_SECRET equal to BETTER_AUTH_SECRET, naming both and no value (AC-18 b)", () => {
    const shared = "shared-secret-VALUE-0123456789-abcdefghij";
    const error = failureOf({
      ...valid,
      BETTER_AUTH_SECRET: shared,
      RATE_LIMIT_HMAC_SECRET: shared,
    });
    expect(error.variables).toEqual(["BETTER_AUTH_SECRET", "RATE_LIMIT_HMAC_SECRET"]);
    expect(error.message).toContain("BETTER_AUTH_SECRET");
    expect(error.message).toContain("RATE_LIMIT_HMAC_SECRET");
    expect(error.message).toContain("must not equal");
    expect(error.message).not.toContain(shared);
  });

  it("treats an empty RATE_LIMIT_HMAC_SECRET as missing", () => {
    const error = failureOf({ ...valid, RATE_LIMIT_HMAC_SECRET: "" });
    expect(error.message).toContain("RATE_LIMIT_HMAC_SECRET (missing)");
  });

  it("requires BETTER_AUTH_SECRET to be at least 32 characters, without echoing it (NUT-17 AC-9)", () => {
    const short = "short-secret-VALUE-123";
    const error = failureOf({ ...valid, BETTER_AUTH_SECRET: short });
    expect(error.variables).toEqual(["BETTER_AUTH_SECRET"]);
    expect(error.message).toContain("BETTER_AUTH_SECRET (invalid)");
    expect(error.message).not.toContain(short);
    expect(parseEnv({ ...valid, BETTER_AUTH_SECRET: VARIED_32 }).BETTER_AUTH_SECRET).toHaveLength(
      32,
    );
  });

  it("keeps the Vercel URL variables optional and passes them on when present", () => {
    expect(parseEnv(valid)).not.toHaveProperty("VERCEL_URL");
    expect(parseEnv({ ...valid, VERCEL_URL: "app-git-x.vercel.app" }).VERCEL_URL).toBe(
      "app-git-x.vercel.app",
    );
  });

  it.each(["DATABASE_URL", "DATABASE_URL_UNPOOLED"] as const)(
    "requires %s and names it when blank or whitespace-only",
    (name) => {
      expect(failureOf({ ...valid, [name]: "" }).message).toContain(`${name} (missing)`);
      expect(failureOf({ ...valid, [name]: "   " }).message).toContain(`${name} (invalid)`);
    },
  );

  it("treats an empty string as missing", () => {
    expect(failureOf({ ...valid, APP_ENV: "" }).message).toContain("APP_ENV (missing)");
  });

  it("names a malformed variable but never prints its value", () => {
    const secretLooking = "not-a-valid-env-SECRET-VALUE-123";
    const error = failureOf({ ...valid, APP_ENV: secretLooking });
    expect(error.message).toContain("APP_ENV (invalid)");
    expect(error.message).not.toContain(secretLooking);
  });

  it("rejects a database URL that is not postgres without echoing it", () => {
    const value = "mysql://user:hunter2@host/db";
    const error = failureOf({ ...valid, DATABASE_URL: value });
    expect(error.variables).toEqual(["DATABASE_URL"]);
    expect(error.message).toContain("DATABASE_URL (invalid)");
    expect(error.message).not.toContain("hunter2");
  });
});

const resendSettings = {
  RESEND_API_KEY: "FAKE_KEY_NOT_REAL_0000",
  EMAIL_FROM: "Nutrelia <noreply@example.test>",
} as const;
const resend = { ...valid, EMAIL_TRANSPORT: "resend", ...resendSettings } as const;

describe("email transport settings (NUT-13 AC-7)", () => {
  it("AC-7 returns the Resend key and sender when the transport is resend", () => {
    expect(parseEnv(resend)).toEqual(resend);
  });

  it.each(Object.keys(resendSettings))("AC-7 names %s when it is missing for resend", (name) => {
    const error = failureOf({ ...resend, [name]: undefined });
    expect(error.variables).toEqual([name]);
    expect(error.message).toContain(`${name} (missing)`);
  });

  it("AC-7 names both when both are missing, in a fixed order", () => {
    const error = failureOf({ ...valid, EMAIL_TRANSPORT: "resend" });
    expect(error.variables).toEqual(["RESEND_API_KEY", "EMAIL_FROM"]);
  });

  it.each(["", " ", "   ", "\t\n"])("AC-7 counts %j as missing, never as a value", (blank) => {
    for (const name of Object.keys(resendSettings)) {
      const error = failureOf({ ...resend, [name]: blank });
      expect(error.variables).toEqual([name]);
      expect(error.message).toContain(`${name} (missing)`);
    }
  });

  it("AC-7 does not require the key or sender for the outbox transport", () => {
    expect(parseEnv(valid)).toEqual(valid);
  });

  it("AC-7 ignores malformed or blank sender settings when the transport is outbox", () => {
    expect(parseEnv({ ...valid, RESEND_API_KEY: " ", EMAIL_FROM: "not an address" })).toEqual(
      valid,
    );
  });

  // QLT-01 / SEC-02: the value that is checked is the value that is used.
  it.each([" ", "\t", "\n", "\r\n"])(
    "AC-7 trims surrounding whitespace %j from both settings",
    (pad) => {
      const env = parseEnv({
        ...resend,
        RESEND_API_KEY: `${pad}${resendSettings.RESEND_API_KEY}${pad}`,
        EMAIL_FROM: `${pad}${resendSettings.EMAIL_FROM}${pad}`,
      });
      expect(env).toEqual(resend);
    },
  );

  it("AC-7 returns a sender with a trailing CR/LF without the line break", () => {
    const env = parseEnv({ ...resend, EMAIL_FROM: "noreply@example.test\r\n" });
    expect(env).toMatchObject({ EMAIL_FROM: "noreply@example.test" });
  });

  it("AC-7 checks no provider prefix on the key", () => {
    expect(parseEnv({ ...resend, RESEND_API_KEY: "x" }).EMAIL_TRANSPORT).toBe("resend");
  });

  it.each([
    "noreply@example.test",
    "Nutrelia <noreply@example.test>",
    "Nutrelia <onboarding@resend.dev>",
  ])("accepts the sender %j", (from) => {
    expect(parseEnv({ ...resend, EMAIL_FROM: from }).EMAIL_TRANSPORT).toBe("resend");
  });

  it.each([
    "Nutrelia",
    "<>",
    "Nutrelia <noreply>",
    "noreply@example.test\r\nBcc: x@example.test",
    "Nutrelia\n<noreply@example.test>",
    `${"a".repeat(320)}@example.test`,
  ])("rejects the sender %j without echoing it", (from) => {
    const error = failureOf({ ...resend, EMAIL_FROM: from });
    expect(error.message).toContain("EMAIL_FROM (invalid)");
    expect(error.message).not.toContain("Bcc");
  });

  it("never prints a secret value in the error", () => {
    const error = failureOf({ ...resend, RESEND_API_KEY: "", EMAIL_FROM: "SENTINEL_FROM_91c2" });
    expect(error.message).not.toContain("SENTINEL_FROM_91c2");
    expect(JSON.stringify(error.variables)).not.toContain("SENTINEL");
  });
});

describe("APP_ENV is required whatever the transport (NUT-13 AC-9)", () => {
  const withoutAppEnv = (source: Record<string, string>): Record<string, string | undefined> => ({
    ...source,
    APP_ENV: undefined,
  });

  it.each([
    ["outbox", valid],
    ["resend", resend],
  ])("AC-9 refuses to boot without APP_ENV (%s)", (_transport, source) => {
    const error = failureOf(withoutAppEnv(source));
    expect(error.variables).toEqual(["APP_ENV"]);
    expect(error.message).toContain("APP_ENV (missing)");
  });

  it.each(["", "   ", "production", "prod", "staging", "Preview", " preview", "preview ", "ci2"])(
    "AC-9 refuses APP_ENV %j for both transports and names APP_ENV only",
    (value) => {
      for (const source of [valid, resend]) {
        const error = failureOf({ ...source, APP_ENV: value });
        expect(error.variables).toEqual(["APP_ENV"]);
        expect(error.message).not.toContain(`"${value}"`);
      }
    },
  );

  it.each(["local", "ci", "preview"])("AC-9 accepts APP_ENV %s", (value) => {
    expect(parseEnv({ ...resend, APP_ENV: value, DEV_PAGES_KEY: TEST_DEV_PAGES_KEY }).APP_ENV).toBe(
      value,
    );
  });

  it("AC-9 reports every fault at once, APP_ENV first, with no values", () => {
    const error = failureOf({
      APP_ENV: "SENTINEL_APP_ENV_6e1d",
      EMAIL_TRANSPORT: "resend",
      ...databaseUrls,
      BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
      RATE_LIMIT_HMAC_SECRET: TEST_RATE_LIMIT_SECRET,
    });
    expect(error.variables).toEqual(["APP_ENV", "RESEND_API_KEY", "EMAIL_FROM"]);
    expect(error.message).not.toContain("SENTINEL");
  });
});

// NUT-98 AC-6 (C46): the key that opens /dev/* on a hosted environment. The gate itself is tested
// in src/server/security/dev-pages-gate.test.ts and the e2e specs; this is the schema half.
describe("DEV_PAGES_KEY (NUT-98 AC-6)", () => {
  const preview = { ...valid, APP_ENV: "preview" };

  it("AC-6 is required on the preview and the error names the variable only", () => {
    const error = failureOf(preview);
    expect(error.variables).toEqual(["DEV_PAGES_KEY"]);
    expect(error.message).toContain("DEV_PAGES_KEY (missing)");
  });

  it("QLT-01 a missing key is reported together with another missing variable, not hidden by it", () => {
    const without = Object.fromEntries(
      Object.entries(preview).filter(([name]) => name !== "RATE_LIMIT_HMAC_SECRET"),
    );
    const error = failureOf(without);
    expect([...error.variables].sort()).toEqual(["DEV_PAGES_KEY", "RATE_LIMIT_HMAC_SECRET"]);
    expect(error.message).toContain("DEV_PAGES_KEY (missing)");
    expect(error.message).toContain("RATE_LIMIT_HMAC_SECRET (missing)");
  });

  it("QLT-01 a key that is too short is reported once, as invalid, alongside another bad variable", () => {
    const error = failureOf({ ...preview, DEV_PAGES_KEY: "short", DATABASE_URL: "not-a-url" });
    expect([...error.variables].sort()).toEqual(["DATABASE_URL", "DEV_PAGES_KEY"]);
    expect(error.message).toContain("DEV_PAGES_KEY (invalid)");
  });

  it.each(["", "   ", "\t\n"])(
    "AC-6 counts a blank key (%j) as missing on the preview",
    (blank) => {
      const error = failureOf({ ...preview, DEV_PAGES_KEY: blank });
      expect(error.message).toContain("DEV_PAGES_KEY (missing)");
    },
  );

  it.each(["local", "ci"])("AC-6 is optional on %s, and absent stays absent", (appEnv) => {
    const env = parseEnv({ ...valid, APP_ENV: appEnv });
    expect(env.DEV_PAGES_KEY).toBeUndefined();
    expect(Object.hasOwn(env, "DEV_PAGES_KEY")).toBe(false);
  });

  it.each([
    ["42 characters", "k".repeat(42), false],
    ["43 characters", "k".repeat(43), true],
    ["44 characters", "k".repeat(44), true],
    ["10,000 characters", "k".repeat(10_000), true],
  ])("AC-6 on the preview a key of %s is valid=%s", (_label, key, valid43) => {
    if (valid43) {
      expect(parseEnv({ ...preview, DEV_PAGES_KEY: key }).DEV_PAGES_KEY).toBe(key);
    } else {
      expect(failureOf({ ...preview, DEV_PAGES_KEY: key }).message).toContain(
        "DEV_PAGES_KEY (invalid)",
      );
    }
  });

  it.each(["local", "ci"])("AC-6 a key that is set on %s follows the same minimum", (appEnv) => {
    expect(failureOf({ ...valid, APP_ENV: appEnv, DEV_PAGES_KEY: "short" }).message).toContain(
      "DEV_PAGES_KEY (invalid)",
    );
    expect(
      parseEnv({ ...valid, APP_ENV: appEnv, DEV_PAGES_KEY: TEST_DEV_PAGES_KEY }),
    ).toMatchObject({
      DEV_PAGES_KEY: TEST_DEV_PAGES_KEY,
    });
  });

  it("AC-6 never prints the key, valid or not, in an error", () => {
    const sentinel = "SENTINEL_DEV_KEY_7f3a";
    const error = failureOf({ ...preview, DEV_PAGES_KEY: sentinel });
    expect(error.message).not.toContain(sentinel);
    const other = failureOf({ ...preview, DEV_PAGES_KEY: TEST_DEV_PAGES_KEY, DATABASE_URL: "x" });
    expect(other.message).not.toContain(TEST_DEV_PAGES_KEY);
  });
});

describe("devPagesGateConfig (NUT-98 AC-6)", () => {
  it.each([
    ["local", false],
    ["ci", false],
    ["preview", true],
    ["staging", true],
    ["", true],
    [undefined, true],
  ])("AC-6 APP_ENV %j gives hosted=%s and hands the key through unchanged", (appEnv, hosted) => {
    expect(devPagesGateConfig({ APP_ENV: appEnv, DEV_PAGES_KEY: TEST_DEV_PAGES_KEY })).toEqual({
      key: TEST_DEV_PAGES_KEY,
      hosted,
    });
  });

  it("AC-6 reads leniently: a missing or blank key is returned as set, never thrown on", () => {
    expect(devPagesGateConfig({ APP_ENV: "preview" })).toEqual({ key: undefined, hosted: true });
    expect(devPagesGateConfig({ APP_ENV: "ci", DEV_PAGES_KEY: "" })).toEqual({
      key: "",
      hosted: false,
    });
  });
});

// NUT-98 SEC-02 (architecture section 8 "Hosted signal"): a Vercel deployment is hosted whatever
// APP_ENV says, in the schema (build and boot) and in the gate (runtime).
describe("isVercelDeployment (SEC-02)", () => {
  it.each([
    [{}, false],
    [{ VERCEL: "" }, false],
    [{ VERCEL: "  " }, false],
    [{ VERCEL_ENV: "preview" }, false],
    [{ VERCEL: "1" }, true],
    [{ VERCEL: "1", VERCEL_ENV: "" }, true],
    [{ VERCEL: "1", VERCEL_ENV: "  " }, true],
    [{ VERCEL: "1", VERCEL_ENV: "preview" }, true],
    [{ VERCEL: "1", VERCEL_ENV: "production" }, true],
    [{ VERCEL: "1", VERCEL_ENV: "PREVIEW" }, true],
    [{ VERCEL: "1", VERCEL_ENV: "staging" }, true],
    [{ VERCEL: " 1 ", VERCEL_ENV: "preview" }, true],
    [{ VERCEL: "true", VERCEL_ENV: "preview" }, true],
    [{ VERCEL: "1", VERCEL_ENV: "development" }, false],
    [{ VERCEL: "1", VERCEL_ENV: " Development " }, false],
  ])("SEC-02 %j gives %s", (source, expected) => {
    expect(isVercelDeployment(source)).toBe(expected);
  });
});

describe("a Vercel deployment must be hosted (SEC-02)", () => {
  const onVercel = { VERCEL: "1", VERCEL_ENV: "preview" } as const;

  it.each(["local", "ci"])(
    "SEC-02 refuses APP_ENV=%s on a deployment, naming variables only",
    (appEnv) => {
      const error = failureOf({ ...valid, ...onVercel, APP_ENV: appEnv });
      expect(error.variables).toEqual(["APP_ENV"]);
      expect(error.message).toContain("APP_ENV (invalid)");
      expect(error.message).toContain("VERCEL and VERCEL_ENV");
      expect(error.message).not.toContain(appEnv === "ci" ? "preview" : "local");
    },
  );

  it("SEC-02 accepts APP_ENV=local with VERCEL_ENV=development (vercel dev, vercel env pull)", () => {
    expect(
      parseEnv({ ...valid, VERCEL: "1", VERCEL_ENV: "development", APP_ENV: "local" }).APP_ENV,
    ).toBe("local");
  });

  it("SEC-02 accepts APP_ENV=preview on a deployment when the key is set", () => {
    expect(
      parseEnv({ ...valid, ...onVercel, APP_ENV: "preview", DEV_PAGES_KEY: TEST_DEV_PAGES_KEY })
        .APP_ENV,
    ).toBe("preview");
  });

  it("SEC-02 still needs the key on the preview deployment", () => {
    expect(failureOf({ ...valid, ...onVercel, APP_ENV: "preview" }).variables).toEqual([
      "DEV_PAGES_KEY",
    ]);
  });

  it("SEC-02 a developer machine without VERCEL is unaffected", () => {
    expect(parseEnv({ ...valid, APP_ENV: "ci" }).APP_ENV).toBe("ci");
  });

  it.each([
    [{ APP_ENV: "local", VERCEL: "1", VERCEL_ENV: "preview" }, true],
    [{ APP_ENV: "ci", VERCEL: "1" }, true],
    [{ APP_ENV: "local", VERCEL: "1", VERCEL_ENV: "development" }, false],
    [{ APP_ENV: "local" }, false],
    [{ APP_ENV: "preview" }, true],
    [{}, true],
  ])("SEC-02 the gate config for %j is hosted=%s", (source, hosted) => {
    expect(devPagesGateConfig(source).hosted).toBe(hosted);
  });
});

// C100 (architecture section 16, v1.0.29, T12): the Sentry name check of NUT-116 (S6) and the preview
// key and Vercel-hosted checks of NUT-98 live in one `parseEnv`. These cases prove they do not hide each other.
describe("the Sentry contract and the /dev key together (C100, T12)", () => {
  /** A synthetic project address on a reserved test domain; no real DSN anywhere (D-005). */
  const DSN = "https://publickey@o0.ingest.example.test/1";
  const preview = { ...valid, APP_ENV: "preview", DEV_PAGES_KEY: TEST_DEV_PAGES_KEY } as const;

  it("T12 a preview with the key and a valid SENTRY_DSN parses", () => {
    const env = parseEnv({ ...preview, SENTRY_DSN: DSN });
    expect(env.APP_ENV).toBe("preview");
    expect(env.SENTRY_DSN).toBe(DSN);
    expect(env.DEV_PAGES_KEY).toBe(TEST_DEV_PAGES_KEY);
  });

  it("T12 the same with SENTRY_ENVIRONMENT set is refused, naming only that variable (S6 first)", () => {
    const error = failureOf({ ...preview, SENTRY_DSN: DSN, SENTRY_ENVIRONMENT: "production" });
    expect(error.variables).toEqual(["SENTRY_ENVIRONMENT"]);
    expect(error.message).toContain("SENTRY_ENVIRONMENT");
    for (const secret of [DSN, TEST_DEV_PAGES_KEY, "production"]) {
      expect(error.message).not.toContain(secret);
    }
  });

  it("T12 APP_ENV=ci on a preview deployment with a SENTRY_DSN is refused on APP_ENV with the vercel-hosted note", () => {
    const error = failureOf({
      ...valid,
      APP_ENV: "ci",
      VERCEL: "1",
      VERCEL_ENV: "preview",
      SENTRY_DSN: DSN,
    });
    expect(error.variables).toEqual(["APP_ENV"]);
    expect(error.message).toContain("APP_ENV (invalid)");
    expect(error.message).toContain("VERCEL and VERCEL_ENV");
    expect(error.message).not.toContain(DSN);
  });
});
