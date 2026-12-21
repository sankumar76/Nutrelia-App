import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import messages from "../../../src/messages/en.json";
import { ROOT, readText } from "../../support/files";

// QA acceptance, NUT-97 source scans (docs/07-qa/NUT-97-test-cases.md): AC8-06, AC12-05, AC12-08
// (only the hosted reservation is inserted true), AC14-04, AC15-01, AC17-02, AC18-02, AC18-09 (the
// workflow part), AC18-16, AC18-18 (c), X-06. Scans read source text; they prove a rule is kept, not
// that a behaviour works (the integration specs do that).

function walk(directory: string, accept: (path: string) => boolean): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(join(ROOT, directory))) {
    const path = join(directory, entry).replaceAll("\\", "/");
    const info = statSync(join(ROOT, path));
    if (info.isDirectory()) found.push(...walk(path, accept));
    else if (accept(path)) found.push(path);
  }
  return found;
}

const isProduction = (path: string): boolean =>
  /\.(ts|tsx)$/.test(path) && !/\.test\.(ts|tsx)$/.test(path);
const THROTTLE_FILES = [
  ...walk("src/server/rate-limit", isProduction),
  "src/server/services/throttle.ts",
  "src/server/repositories/auth-attempt-repository.ts",
];
const THROTTLE_PATH = [
  ...THROTTLE_FILES,
  "src/server/services/login-service.ts",
  "src/server/services/auth-service.ts",
  "src/actions/auth.ts",
];

function offenders(files: readonly string[], pattern: RegExp): string[] {
  return files.filter((file) => pattern.test(readText(file)));
}

/** Source without comments, so a rule about code is not tripped by a sentence about it. */
function code(file: string): string {
  return readText(file)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}

describe("scan inventory", () => {
  it("finds the files the scans are about (a moved folder must not turn a scan into a no-op)", () => {
    expect(THROTTLE_FILES).toEqual(
      expect.arrayContaining([
        "src/server/rate-limit/client-ip.ts",
        "src/server/rate-limit/keys.ts",
        "src/server/services/throttle.ts",
        "src/server/repositories/auth-attempt-repository.ts",
      ]),
    );
  });
});

describe("AC8-06 a refusal is expected traffic: no console.* and no Sentry in the throttle", () => {
  it("has none outside the fixed-word logger", () => {
    expect(offenders(THROTTLE_FILES, /console\.\w+\(/)).toEqual([]);
    expect(
      offenders(
        THROTTLE_PATH.map((file) => file),
        /@sentry|Sentry\./,
      ),
    ).toEqual([]);
    expect(offenders(THROTTLE_PATH, /console\.\w+\(/)).toEqual([]);
  });
});

describe("AC12-05 the hosted decision depends on APP_ENV only", () => {
  it("no NODE_ENV or VERCEL read in the throttle code", () => {
    expect(
      offenders(
        THROTTLE_FILES.map((file) => file),
        /NODE_ENV|VERCEL|process\.env/,
      ),
    ).toEqual([]);
    // Since the QLT-04 / SEC-01 fix the decision is one exhaustive map keyed by APP_ENV (isHostedEnv).
    expect(code("src/server/services/throttle.ts")).toContain("isHostedEnv(getEnv().APP_ENV)");
    expect(code("src/server/rate-limit/client-ip.ts")).toContain("isHostedEnv(appEnv)");
    expect(code("src/server/services/throttle.ts")).not.toContain('"preview"');
  });
});

describe("AC12-08 only the hosted GLOBAL reservation is ever inserted true", () => {
  it("the repository default is false, and the single `true` path is the reservation flag of recordAndCount", () => {
    const repository = code("src/server/repositories/auth-attempt-repository.ts");
    expect(repository).toMatch(/insertAttempt\(key: AttemptKey, success = false\)/);
    const throttle = code("src/server/services/throttle.ts");
    const calls = [...throttle.matchAll(/insertAttempt\(([^)]*)\)/g)].map((match) => match[1]);
    expect(calls).toEqual(["row, reservation"]);
    const reservationCalls = [
      ...throttle.matchAll(/recordAndCount\(([^;]*?),\s*\{\s*reservation:\s*true\s*\}\s*\)/gs),
    ];
    expect(reservationCalls).toHaveLength(1);
    expect(reservationCalls[0]?.[0]).toContain("globalSignupKey()");
    expect(
      offenders(
        ["src/server/services/login-service.ts", "src/server/services/auth-service.ts"],
        /success:\s*true/,
      ),
    ).toEqual([]);
  });
});

describe("AC14-04 the throttle insert is not inside the Better Auth transaction", () => {
  it("`transaction: true` of the Better Auth Prisma adapter is unchanged, and no $transaction wraps a throttle statement", () => {
    expect(readText("src/server/auth/auth.ts")).toMatch(/transaction:\s*true/);
    expect(offenders(THROTTLE_FILES, /\$transaction/)).toEqual([]);
  });
});

describe("AC15-01 sign-up refusal copy, and the library string stays gone", () => {
  const EXPECTED =
    "Too many sign-up attempts for now. We have not created an account. Please wait a while and try again.";
  it("en.json holds exactly the text of ux-spec 4.7.3", () => {
    const register = (messages as { Auth: { register: { errors: Record<string, string> } } }).Auth
      .register.errors;
    expect(register["rateLimited"]).toBe(EXPECTED);
  });
  it("the register action maps RATE_LIMITED to that key and nothing else", () => {
    expect(code("src/actions/auth.ts")).toMatch(
      /case "rate_limited":[\s\S]*?fail\("RATE_LIMITED", t\("rateLimited"\)/,
    );
  });
  it("the library strings are in no source, e2e or test file", () => {
    // Needles are built from parts so that this file does not contain them.
    const needles = [
      ["Too many tries", " in a short time"].join(""),
      ["Wait a few", " seconds"].join(""),
    ];
    const files = [
      ...walk("src", () => true),
      ...walk("e2e", () => true),
      ...walk("tests", () => true),
    ].filter((file) => /\.(ts|tsx|json|md)$/.test(file));
    for (const needle of needles) {
      expect(
        files.filter((file) => readFileSync(join(ROOT, file), "utf8").includes(needle)),
      ).toEqual([]);
    }
  });
});

describe("AC17-02 the query builder only", () => {
  it("no raw SQL in the throttle code", () => {
    expect(offenders(THROTTLE_FILES, /\$queryRaw|\$executeRaw|Prisma\.sql|Prisma\.raw/)).toEqual(
      [],
    );
    expect(
      offenders(THROTTLE_FILES, /\b(SELECT|INSERT INTO|DELETE FROM|UPDATE)\b\s+["\w]/),
    ).toEqual([]);
  });
  it("the purge compares attemptedAt with `lt` a Date cutoff", () => {
    expect(code("src/server/repositories/auth-attempt-repository.ts")).toMatch(
      /deleteMany\(\{\s*where: \{ attemptedAt: \{ lt: cutoff \} \}/,
    );
  });
});

describe("AC18-02 migration catalogue (static)", () => {
  const folder = readdirSync(join(ROOT, "prisma/migrations")).filter((name) =>
    name.endsWith("_auth_attempt"),
  );
  it("one migration folder named <timestamp>_auth_attempt", () => {
    expect(folder).toHaveLength(1);
    expect(folder[0]).toMatch(/^\d{14}_auth_attempt$/);
  });
  const sql = (): string => readText(`prisma/migrations/${folder[0] ?? ""}/migration.sql`);
  it("table, enums, columns and index follow coding standards section 10", () => {
    expect(sql()).toMatch(
      /CREATE TYPE "auth_attempt_action" AS ENUM \('LOGIN', 'SIGNUP', 'RESET_REQUEST', 'VERIFY_RESEND'\)/,
    );
    expect(sql()).toMatch(
      /CREATE TYPE "auth_attempt_key_type" AS ENUM \('ACCOUNT', 'EMAIL', 'USERNAME', 'IP', 'GLOBAL'\)/,
    );
    expect(sql()).toContain('CREATE TABLE "auth_attempt"');
    for (const column of [
      '"key_hash" TEXT NOT NULL',
      '"success" BOOLEAN NOT NULL DEFAULT false',
      '"attempted_at" TIMESTAMPTZ',
    ]) {
      expect(sql()).toContain(column);
    }
    expect(sql()).toMatch(
      /CREATE INDEX "idx_auth_attempt_action_key_type_key_hash_attempted_at" ON "auth_attempt"\("action", "key_type", "key_hash", "attempted_at" DESC\)/,
    );
  });
  it("no foreign key and no personal column", () => {
    expect(sql()).not.toMatch(/REFERENCES|FOREIGN KEY/i);
    expect(sql()).not.toMatch(/"(ip|ip_address|identifier|email|username|user_agent|user_id)"/i);
  });
});

describe("AC18-09 workflow wiring (the .env.example part is read by the reviewers; env files are not opened by QA)", () => {
  it.each([".github/workflows/ci.yml", ".github/workflows/nfr.yml"])(
    "%s generates a masked throwaway value, different from the auth secret",
    (file) => {
      const text = readText(file);
      expect(text).toMatch(/rate_limit_secret=\$\(openssl rand -hex 32\)/);
      expect(text).toMatch(/echo "::add-mask::\$rate_limit_secret"/);
      expect(text).toMatch(/echo "RATE_LIMIT_HMAC_SECRET=\$rate_limit_secret" >> "\$GITHUB_ENV"/);
      // No literal secret: no assignment of a 32+ character literal to the variable.
      expect(text).not.toMatch(/RATE_LIMIT_HMAC_SECRET:\s*["']?[A-Za-z0-9+/_-]{32,}/);
    },
  );
  it("the e2e fallback constants are labelled non-secret and differ from each other", () => {
    const config = readText("playwright.config.ts");
    expect(config).toMatch(/E2E_RATE_LIMIT_SECRET = "[^"]{32,}"/);
    expect(config).toMatch(/not a (real )?secret/);
    const auth = /E2E_AUTH_SECRET = "([^"]+)"/.exec(config)?.[1];
    const limit = /E2E_RATE_LIMIT_SECRET = "([^"]+)"/.exec(config)?.[1];
    expect(auth).toBeDefined();
    expect(limit).toBeDefined();
    expect(auth).not.toBe(limit);
  });
});

describe("AC18-16 no magic window literal in the helper, the services or the actions", () => {
  it("no 900, 3600 or 86400 in code outside src/config/rate-limits.ts", () => {
    const pattern = /(?<![\w.])(900|3600|3_600|86400|86_400)(?![\w])/;
    expect(THROTTLE_PATH.filter((file) => pattern.test(code(file)))).toEqual([]);
  });
});

describe("AC18-18 (c) no HTTP Retry-After header is set by this story", () => {
  it("nothing outbound in actions, helper, services, app routes or the proxy", () => {
    const roots = ["src/actions", "src/server/rate-limit", "src/server/services", "src/app"];
    const files = [...roots.flatMap((root) => walk(root, isProduction)), "src/proxy.ts"];
    expect(offenders(files, /retry-after/i)).toEqual([]);
  });
});

describe("X-06 the HMAC secret stays on the server", () => {
  it("is named only in the env schema, the key derivation and the throttle (plus their tests)", () => {
    const users = walk("src", (path) => /\.(ts|tsx)$/.test(path)).filter((file) =>
      readText(file).includes("RATE_LIMIT_HMAC_SECRET"),
    );
    const allowed = [
      "src/server/config/env-schema.ts",
      "src/server/config/env.test.ts",
      "src/server/rate-limit/keys.ts",
      "src/server/services/throttle.ts",
      "src/server/services/throttle.test.ts",
      "src/instrumentation.test.ts",
    ];
    expect(users.filter((file) => !allowed.includes(file))).toEqual([]);
  });
  it("no component and no client file imports the throttle, the keys or the env module", () => {
    const clientFiles = walk("src/components", isProduction);
    const bad = clientFiles.filter((file) => {
      const text = readText(file);
      const client = /^\s*["']use client["']/m.test(text);
      return (
        /server\/(rate-limit|services\/throttle)|auth-attempt-repository/.test(text) ||
        (client && /server\/config\/env/.test(text))
      );
    });
    expect(bad.map((file) => relative("", file))).toEqual([]);
  });
  it("key digests are never passed to a logger", () => {
    expect(
      offenders(
        ["src/server/services/throttle.ts"],
        /log(Error|Info|Warn)\([^)]*(keyHash|hash|secret)/i,
      ),
    ).toEqual([]);
  });
});
