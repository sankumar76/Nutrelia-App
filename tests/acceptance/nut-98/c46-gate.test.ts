import { describe, expect, it } from "vitest";
import {
  decideDevPagesAccess,
  DEV_PAGES_CHALLENGE,
  isDevPagesPath,
  MAX_AUTHORIZATION_LENGTH,
} from "../../../src/server/security/dev-pages-gate";
import {
  devPagesGateConfig,
  isHostedEnv,
  MIN_DEV_PAGES_KEY_LENGTH,
  parseEnv,
} from "../../../src/server/config/env-schema";
import { TEST_AUTH_SECRET, TEST_RATE_LIMIT_SECRET } from "../../support/auth-secret";

// QA acceptance, NUT-98 AC-6 / C46 (docs/07-qa/NUT-98-test-cases.md AC6-01, AC6-04, AC6-05, AC6-12,
// AC6-13, AC6-14, AC6-16, AC6-17, SEC-01 of the security review). A decision table written from the AC
// and architecture section 8 "Developer pages", independent of the developer's own unit file.

// Labelled throwaways, never a real key. QA-only, different from the developer's constants.
const KEY = "qa98-gate-key-not-a-real-key-0123456789-abcdefgh";
const OTHER = "qa98-other-key-not-a-real-key-0123456789-abcdef";
const basic = (password: string, user = "qa"): string =>
  `Basic ${Buffer.from(`${user}:${password}`, "utf8").toString("base64")}`;
const decide = (
  overrides: Partial<Parameters<typeof decideDevPagesAccess>[0]> = {},
): ReturnType<typeof decideDevPagesAccess> =>
  decideDevPagesAccess({
    pathname: "/dev/outbox",
    authorization: null,
    key: KEY,
    hosted: true,
    ...overrides,
  });

describe("NUT-98 AC-6 decision table (hosted x key x credentials)", () => {
  it.each([
    ["AC6-01 hosted, key set, no credentials", { authorization: null }, "refused"],
    ["AC6-01 hosted, key set, wrong key", { authorization: basic(OTHER) }, "refused"],
    ["AC6-01 hosted, key set, right key", { authorization: basic(KEY) }, "allowed"],
    ["AC6-05 the user part is ignored", { authorization: basic(KEY, "anybody") }, "allowed"],
    ["AC6-05 an empty user part is fine", { authorization: basic(KEY, "") }, "allowed"],
    [
      "AC6-05 scheme is case-insensitive",
      { authorization: basic(KEY).replace("Basic", "bAsIc") },
      "allowed",
    ],
    ["AC6-05 key as prefix of the password", { authorization: basic(`${KEY}x`) }, "refused"],
    [
      "AC6-05 key without its last character",
      { authorization: basic(KEY.slice(0, -1)) },
      "refused",
    ],
    ["AC6-05 key in upper case", { authorization: basic(KEY.toUpperCase()) }, "refused"],
    ["AC6-05 key with a trailing space", { authorization: basic(`${KEY} `) }, "refused"],
    ["AC6-05 empty password", { authorization: basic("") }, "refused"],
    ["AC6-05 Bearer scheme with the key", { authorization: `Bearer ${KEY}` }, "refused"],
    ["AC6-05 the bare key as the header", { authorization: KEY }, "refused"],
    [
      "AC6-05 Basic with no colon in the decoded value",
      { authorization: `Basic ${Buffer.from(KEY).toString("base64")}` },
      "refused",
    ],
    [
      "AC6-05 two credentials in one header",
      { authorization: `${basic(OTHER)}, ${basic(KEY)}` },
      "refused",
    ],
    ["AC6-05 trailing space after the credentials", { authorization: `${basic(KEY)} ` }, "refused"],
    [
      "AC6-05 two spaces after the scheme",
      { authorization: basic(KEY).replace("Basic ", "Basic  ") },
      "refused",
    ],
    ["AC6-05 not valid base64", { authorization: "Basic !!!not-base64!!!" }, "refused"],
    [
      "AC6-04 hosted, no key configured: closed even with credentials",
      { key: undefined, authorization: basic(KEY) },
      "refused",
    ],
    [
      "AC6-04 hosted, blank key configured: closed",
      { key: "   ", authorization: basic("   ") },
      "refused",
    ],
    [
      "AC6-04 hosted, empty key configured: closed",
      { key: "", authorization: basic("") },
      "refused",
    ],
    [
      "AC6-16 not hosted, no key: open (local and ci stay as today)",
      { hosted: false, key: undefined },
      "allowed",
    ],
    [
      "AC6-16 not hosted, key set, no credentials: refused",
      { hosted: false, authorization: null },
      "refused",
    ],
    [
      "AC6-16 not hosted, key set, right key: allowed",
      { hosted: false, authorization: basic(KEY) },
      "allowed",
    ],
  ] as const)("%s", (_name, overrides, expected) => {
    expect(decide(overrides)).toBe(expected);
  });

  it("AC6-05 a password that holds colons is the part after the FIRST colon", () => {
    const colonKey = `${KEY}:with:colons:inside`;
    expect(decide({ key: colonKey, authorization: basic(colonKey) })).toBe("allowed");
    expect(decide({ key: colonKey, authorization: basic(KEY) })).toBe("refused");
  });

  it("AC6-05 a key with non-ASCII characters compares as UTF-8 bytes", () => {
    const unicode = `${KEY}-ünïcödé-密钥`;
    expect(decide({ key: unicode, authorization: basic(unicode) })).toBe("allowed");
    expect(decide({ key: unicode, authorization: basic(KEY) })).toBe("refused");
  });

  it("AC6-05 the header limit: a header within 1024 characters is read, one above is refused unread", () => {
    // pad the user part: base64 moves in steps of 4 characters, so ask for a length and take the next
    const withLength = (target: number): string => {
      let user = "";
      let header = basic(KEY, user);
      while (header.length < target) {
        user += "u";
        header = basic(KEY, user);
      }
      return header;
    };
    const within = withLength(MAX_AUTHORIZATION_LENGTH - 6);
    const above = withLength(MAX_AUTHORIZATION_LENGTH + 1);
    expect(within.length).toBeLessThanOrEqual(MAX_AUTHORIZATION_LENGTH);
    expect(above.length).toBeGreaterThan(MAX_AUTHORIZATION_LENGTH);
    expect(decide({ authorization: within })).toBe("allowed");
    expect(decide({ authorization: above })).toBe("refused");
  });
});

describe("NUT-98 AC-6 which paths belong to /dev/* (AC6-07, AC6-14)", () => {
  it.each([
    "/dev",
    "/dev/",
    "/dev/outbox",
    "/dev/components",
    "/dev/does-not-exist",
    "/DEV/outbox",
    "/Dev/outbox",
    "/%64ev/outbox",
    "/%44EV/outbox",
    "/d%65v/outbox",
    "//dev/outbox",
    "///dev/outbox",
    "/dev%2Foutbox",
    "/dev%2foutbox",
    "/\\dev/outbox",
    "/dev\\outbox",
    "/dev/%ZZ",
    "/dev/%E0%A4%A",
    "/%E0%A4%A/dev",
  ])("AC6-07 gated: %s", (pathname) => {
    // the malformed escapes decode leniently and never throw; the path is still /dev/*
    expect(() => isDevPagesPath(pathname)).not.toThrow();
    if (pathname.includes("%E0%A4%A/dev")) return; // first segment is broken: Next.js 404s it, no page
    expect(isDevPagesPath(pathname), pathname).toBe(true);
  });

  it.each([
    "/",
    "/developer",
    "/dev-tools",
    "/devs/outbox",
    "/x/dev/outbox",
    "/api/dev",
    "/login",
    "/diary",
    "/%2564ev/outbox",
    "/dev%20/outbox",
    "/dev%00/outbox",
    "/dev;x/outbox",
    "/dev.rsc",
    "/_next/static/dev/x.js",
  ])("AC6-07 not gated (Next.js serves no /dev page for it): %s", (pathname) => {
    expect(isDevPagesPath(pathname), pathname).toBe(false);
  });

  it("AC6-14 a path that is not /dev/* is not-gated even with no key on a hosted server", () => {
    expect(decide({ pathname: "/login", key: undefined })).toBe("not-gated");
    expect(decide({ pathname: "/api/live", authorization: null })).toBe("not-gated");
  });

  it("AC6-14 every spelling of /dev/* is refused without credentials", () => {
    for (const pathname of [
      "/DEV/outbox",
      "/%64ev/outbox",
      "//dev/outbox",
      "/dev%2Foutbox",
      "/\\dev/x",
    ]) {
      expect(decide({ pathname }), pathname).toBe("refused");
    }
  });
});

describe("NUT-98 AC-6 the 401 challenge text (A-2)", () => {
  it("AC6-02 asks once per session with a Basic realm and UTF-8", () => {
    expect(DEV_PAGES_CHALLENGE).toBe('Basic realm="Nutrelia dev pages", charset="UTF-8"');
  });
});

describe("NUT-98 AC-6 environment contract (AC6-12, AC6-13, AC6-17)", () => {
  const base = {
    EMAIL_TRANSPORT: "outbox",
    DATABASE_URL: "postgresql://u:p@localhost:5432/app",
    DATABASE_URL_UNPOOLED: "postgresql://u:p@localhost:5432/app",
    BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
    RATE_LIMIT_HMAC_SECRET: TEST_RATE_LIMIT_SECRET,
  } as const;
  const messageOf = (source: Record<string, string | undefined>): string => {
    try {
      parseEnv(source);
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
    return "";
  };

  it("AC6-17 preview without the key does not boot, and the message names the variable only", () => {
    const message = messageOf({ ...base, APP_ENV: "preview" });
    expect(message).toContain("DEV_PAGES_KEY");
  });

  it("AC6-17 preview with a key shorter than 43 characters does not boot (42 refused, 43 accepted)", () => {
    expect(MIN_DEV_PAGES_KEY_LENGTH).toBe(43);
    expect(messageOf({ ...base, APP_ENV: "preview", DEV_PAGES_KEY: "k".repeat(42) })).toContain(
      "DEV_PAGES_KEY",
    );
    expect(messageOf({ ...base, APP_ENV: "preview", DEV_PAGES_KEY: "k".repeat(43) })).toBe("");
  });

  it("AC6-17 the error never contains the key that was supplied", () => {
    const sentinel = "QA98_KEY_SENTINEL_short";
    expect(messageOf({ ...base, APP_ENV: "preview", DEV_PAGES_KEY: sentinel })).not.toContain(
      sentinel,
    );
  });

  it.each(["local", "ci"])("AC6-16 %s boots with no key", (appEnv) => {
    expect(messageOf({ ...base, APP_ENV: appEnv })).toBe("");
  });

  it.each(["preview", "production", "Preview", "", undefined, "staging", "ci "])(
    "AC6-13 hosted fails closed for APP_ENV %j",
    (appEnv) => {
      const hosted = appEnv !== "local" && appEnv !== "ci";
      expect(isHostedEnv(appEnv)).toBe(hosted);
      expect(devPagesGateConfig({ APP_ENV: appEnv, DEV_PAGES_KEY: KEY }).hosted).toBe(hosted);
    },
  );
});

describe("NUT-98 AC-6 SEC-01 (security review, fixed in 708f761): the gate does not trust the schema for the key length", () => {
  // A key shorter than the 43-character minimum can only reach the proxy if the boot check was skipped
  // (a runtime variable change without a rebuild). It counts as unset, which is closed when hosted.
  // Written as a failing case against 92bc4ab (`it.fails`, QA evidence), turned into a plain case when
  // the developer's fix landed.
  it("SEC-01 a hosted gate with a too-short key refuses even the credentials that match it", () => {
    const short = "a".repeat(MIN_DEV_PAGES_KEY_LENGTH - 1);
    expect(decide({ key: short, authorization: basic(short) })).toBe("refused");
    expect(decide({ key: "a", authorization: basic("a") })).toBe("refused");
  });

  it("SEC-01 a not-hosted gate with a too-short key behaves as with no key (open), as the security review allows", () => {
    const short = "a".repeat(MIN_DEV_PAGES_KEY_LENGTH - 1);
    expect(decide({ hosted: false, key: short, authorization: null })).toBe("allowed");
  });

  it("SEC-01 at exactly 43 characters the key works, and 42 does not", () => {
    const exact = "a".repeat(MIN_DEV_PAGES_KEY_LENGTH);
    expect(decide({ key: exact, authorization: basic(exact) })).toBe("allowed");
    expect(decide({ key: exact, authorization: basic(exact.slice(1)) })).toBe("refused");
  });
});

describe("NUT-98 AC-6 SEC-02 (security review, fixed in 48d8c00): a Vercel deployment is hosted whatever APP_ENV says", () => {
  it.each([
    ["local", { VERCEL: "1" }, true],
    ["ci", { VERCEL: "1", VERCEL_ENV: "preview" }, true],
    ["ci", { VERCEL: "1", VERCEL_ENV: "production" }, true],
    ["ci", { VERCEL: "1", VERCEL_ENV: "" }, true],
    ["ci", { VERCEL: "1", VERCEL_ENV: "weird" }, true],
    ["local", { VERCEL: "1", VERCEL_ENV: "development" }, false],
    ["local", { VERCEL: "1", VERCEL_ENV: " Development " }, false],
    ["local", {}, false],
    ["ci", { VERCEL: "" }, false],
    ["ci", { VERCEL: "  " }, false],
  ])("SEC-02 APP_ENV=%s with %j: hosted=%s", (appEnv, vercel, hosted) => {
    expect(devPagesGateConfig({ APP_ENV: appEnv, DEV_PAGES_KEY: KEY, ...vercel }).hosted).toBe(
      hosted,
    );
  });

  it("SEC-02 a local or ci APP_ENV on a Vercel deployment does not boot, and the message names variables only", () => {
    const source = {
      EMAIL_TRANSPORT: "outbox",
      DATABASE_URL: "postgresql://u:p@localhost:5432/app",
      DATABASE_URL_UNPOOLED: "postgresql://u:p@localhost:5432/app",
      BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
      RATE_LIMIT_HMAC_SECRET: TEST_RATE_LIMIT_SECRET,
      VERCEL: "1",
      VERCEL_ENV: "preview",
    };
    for (const appEnv of ["local", "ci"]) {
      let message = "";
      try {
        parseEnv({ ...source, APP_ENV: appEnv });
      } catch (error) {
        message = error instanceof Error ? error.message : String(error);
      }
      expect(message, appEnv).toContain("APP_ENV");
      expect(message, appEnv).not.toContain("postgresql://");
    }
  });
});

describe("NUT-98 AC-6 PRF-01 (performance review, fixed in 708f761): the path walk is bounded and still catches every spelling", () => {
  it.each([
    "/%2Fdev/outbox",
    "/%5Cdev/outbox",
    "/%2F%2Fdev/outbox",
    "/%5C%2Fdev/outbox",
    "//%64ev/outbox",
    "/%64%65%76/outbox",
    "/%44%45%56/outbox",
    "/dev%5Coutbox",
    "/dev%5coutbox",
    "\\dev\\outbox",
    "/\\/\\dev",
  ])("AC6-14 gated: %s", (pathname) => {
    expect(isDevPagesPath(pathname), pathname).toBe(true);
  });

  it.each(["/%252Fdev/outbox", "/%2564ev/outbox", "/%E0%A4%A/dev", "/%ZZ/dev", "/%5Cdevs"])(
    "AC6-07 not gated (no /dev page can be reached by it): %s",
    (pathname) => {
      expect(isDevPagesPath(pathname), pathname).toBe(false);
    },
  );

  it("AC6-14 a hostile long path is decided quickly, with the right answer", () => {
    const started = performance.now();
    expect(isDevPagesPath(`/${"/".repeat(200_000)}dev/outbox`)).toBe(true);
    expect(isDevPagesPath(`${"/%ZZ".repeat(60_000)}/dev`)).toBe(false);
    expect(isDevPagesPath(`/${"%2F".repeat(60_000)}dev`)).toBe(true);
    expect(isDevPagesPath(`/${"a".repeat(500_000)}/dev`)).toBe(false);
    expect(performance.now() - started).toBeLessThan(1_000);
  });
});
