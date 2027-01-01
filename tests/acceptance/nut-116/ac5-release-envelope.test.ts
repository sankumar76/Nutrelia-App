import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type * as SentryModule from "@sentry/nextjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ROOT, asArray, asRecord } from "../../support/files";
import { TEST_AUTH_SECRET, TEST_RATE_LIMIT_SECRET } from "../../support/auth-secret";
import {
  PLACEHOLDERS,
  PLACEHOLDER_AUTH as AUTH,
  PLACEHOLDER_COOKIE as COOKIE,
  PLACEHOLDER_DOB as DOB,
  PLACEHOLDER_EMAIL as EMAIL,
  PLACEHOLDER_IP as IP,
  PLACEHOLDER_PASSWORD as PASSWORD,
  SHA,
  SYNTHETIC_DSN,
} from "../../support/nut-116-placeholders";

// QA for NUT-116 AC-5 in the configuration the host will have (QLT-05, SEC-02, follow-up #140): the
// project's REAL init file, a stub transport, hostile errors with placeholder values, and a MATRIX of
// release states. Every release variable the SDK reads is cleared first, so the result never depends
// on the machine that runs the test (the developer's test cleared two of 39 names). Whatever the SDK
// sends in each state (events, release-health sessions) is read whole and checked against an oracle
// typed here. Synthetic data only (D-005); no real DSN, address or person.

const recorded = vi.hoisted(() => ({ envelopes: [] as unknown[], optionsSeen: [] as unknown[] }));

vi.mock("@sentry/nextjs", async (importOriginal) => {
  const actual = await importOriginal<typeof SentryModule>();
  return {
    ...actual,
    init: (options: Parameters<typeof actual.init>[0]) => {
      recorded.optionsSeen.push(options);
      return actual.init({
        ...options,
        transport: () => ({
          send: (envelope: unknown) => {
            recorded.envelopes.push(envelope);
            return Promise.resolve({ statusCode: 200 });
          },
          flush: () => Promise.resolve(true),
        }),
      });
    },
  };
});

const Sentry = await import("@sentry/nextjs");

/** The names the SDK reads to guess a release, read from the installed SDK so a new one is never missed. */
function sdkReleaseVariables(): string[] {
  const source = readFileSync(
    resolve(ROOT, "node_modules/@sentry/core/build/cjs/server.js"),
    "utf8",
  );
  const block = /const COMMIT_ENV_VARS = \[([\s\S]*?)\];/.exec(source)?.[1] ?? "";
  return [...block.matchAll(/"([A-Z0-9_]+)"/g)].map((match) => match[1] ?? "");
}
const RELEASE_VARIABLES = sdkReleaseVariables();

const ALLOWED_EVENT_KEYS = new Set([
  "type",
  "event_id",
  "timestamp",
  "level",
  "platform",
  "environment",
  "release",
  "message",
  "sdk",
  "tags",
  "exception",
]);
const FORBIDDEN_ANYWHERE = [
  "request",
  "user",
  "contexts",
  "extra",
  "breadcrumbs",
  "vars",
  "server_name",
  "modules",
  "spans",
  "did",
  "ip_address",
  "user_agent",
  "cookie",
  "authorization",
  "fingerprint",
  "transaction",
];
const SESSION_TYPES = new Set(["session", "sessions"]);
const SPAN_LIKE = new Set([
  "transaction",
  "span",
  "log",
  "metric",
  "profile",
  "statsd",
  "check_in",
]);

interface Item {
  readonly type: string;
  readonly payload: Record<string, unknown>;
}

function items(): Item[] {
  return recorded.envelopes.flatMap((envelope) =>
    asArray(asArray(envelope)[1]).map((item) => {
      const [header, payload] = asArray(item);
      const type = asRecord(header)["type"];
      if (typeof type !== "string") throw new Error("an envelope item has no type");
      // As sent: JSON drops the `undefined` keys the SDK lists (`did`, `ip_address`, `user_agent`).
      return { type, payload: asRecord(JSON.parse(JSON.stringify(payload))) };
    }),
  );
}

function keysAtAnyDepth(value: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(value)) for (const item of value as unknown[]) keysAtAnyDepth(item, found);
  else if (typeof value === "object" && value !== null)
    for (const [key, child] of Object.entries(value)) {
      found.add(key);
      keysAtAnyDepth(child, found);
    }
  return found;
}

function hostileError(): Error {
  const cause = new Error(`Invalid invocation for ${EMAIL} dob ${DOB}`);
  const error = new Error(`Unique constraint failed on (email) = ${EMAIL}; password ${PASSWORD}`, {
    cause,
  });
  error.name = "PrismaClientKnownRequestError";
  return Object.assign(error, { email: EMAIL, meta: { target: EMAIL }, code: "P2002" });
}

function setEnvironment(release: Readonly<Record<string, string>>): void {
  vi.stubEnv("APP_ENV", "ci");
  vi.stubEnv("EMAIL_TRANSPORT", "outbox");
  vi.stubEnv("DATABASE_URL", "postgresql://user:password@localhost:5432/app");
  vi.stubEnv("DATABASE_URL_UNPOOLED", "postgresql://user:password@localhost:5432/app");
  vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
  vi.stubEnv("RATE_LIMIT_HMAC_SECRET", TEST_RATE_LIMIT_SECRET);
  vi.stubEnv("NEXT_RUNTIME", "nodejs");
  for (const name of RELEASE_VARIABLES) vi.stubEnv(name, "");
  for (const [name, value] of Object.entries(release)) vi.stubEnv(name, value);
}

async function loadInitFile(): Promise<void> {
  vi.resetModules();
  await import("@/sentry.server.config");
}

async function reportHostileFailures(): Promise<void> {
  vi.resetModules();
  const { onRequestError } = await import("@/instrumentation");
  await onRequestError(
    hostileError(),
    {
      path: `/register?email=${encodeURIComponent(EMAIL)}&dob=${DOB}`,
      method: "POST",
      headers: { cookie: COOKIE, authorization: AUTH, "x-forwarded-for": IP },
    },
    { routerKind: "App Router", routePath: "/register", routeType: "action" },
  );
  Sentry.captureException(hostileError());
  Sentry.captureMessage(`message with ${EMAIL} and ${PASSWORD}`);
  Sentry.captureException("a thrown string with " + EMAIL);
  Sentry.captureException({ email: EMAIL, toString: () => PASSWORD });
  await Sentry.flush(5000);
}

afterEach(async () => {
  await Sentry.close();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

beforeEach(() => {
  recorded.envelopes.length = 0;
  recorded.optionsSeen.length = 0;
});

describe("QA-5.0 the oracle knows the SDK's release variables", () => {
  it("found the SDK's list (a smaller list means the reader broke, and every case below would lie)", () => {
    expect(RELEASE_VARIABLES.length).toBeGreaterThanOrEqual(35);
    expect(RELEASE_VARIABLES).toContain("GITHUB_SHA");
    expect(RELEASE_VARIABLES).toContain("VERCEL_GIT_COMMIT_SHA");
    expect(RELEASE_VARIABLES).toContain("GIT_COMMIT");
  });
});

describe.each([
  ["no release known", {}, undefined],
  ["VERCEL_GIT_COMMIT_SHA (the host)", { VERCEL_GIT_COMMIT_SHA: SHA }, SHA],
  ["GITHUB_SHA (CI)", { GITHUB_SHA: SHA }, SHA],
  ["GIT_COMMIT (QLT-05: not one of the two the developer cleared)", { GIT_COMMIT: SHA }, SHA],
  ["SOURCE_VERSION", { SOURCE_VERSION: SHA }, SHA],
  ["a release that is not a hex hash", { GIT_COMMIT: "v1.2.3" }, "v1.2.3"],
] as const)("QA-5.1 AC-5 with %s", (_label, release, expectedRelease) => {
  beforeEach(async () => {
    setEnvironment(release);
    vi.stubEnv("SENTRY_DSN", SYNTHETIC_DSN);
    await loadInitFile();
    // The precondition that makes the case mean what it says (QLT-05).
    expect(Sentry.getClient()?.getOptions().release).toBe(expectedRelease);
  });

  it("every envelope the SDK sends, whole, holds no placeholder, no dropped key and no span", async () => {
    await reportHostileFailures();
    const all = items();
    expect(all.filter((item) => item.type === "event").length).toBeGreaterThanOrEqual(5);

    const text = JSON.stringify(recorded.envelopes);
    for (const placeholder of PLACEHOLDERS) expect(text, placeholder).not.toContain(placeholder);
    for (const item of all) {
      expect(SPAN_LIKE.has(item.type), `item type ${item.type}`).toBe(false);
      expect(item.type, `item type ${item.type}`).toBe("event");
      const keys = keysAtAnyDepth(item.payload);
      for (const key of FORBIDDEN_ANYWHERE)
        expect(keys, `${item.type} item has key "${key}"`).not.toContain(key);
    }
  });

  it("an event holds only allow-listed keys and a release of the safe shape", async () => {
    await reportHostileFailures();
    for (const item of items().filter((candidate) => candidate.type === "event")) {
      for (const key of Object.keys(item.payload))
        expect(ALLOWED_EVENT_KEYS, `event key "${key}"`).toContain(key);
      const release = item.payload["release"];
      if (release !== undefined) expect(release).toMatch(/^[0-9a-f]{7,64}$/);
      expect(item.payload["message"] === undefined || item.payload["message"] === "REDACTED").toBe(
        true,
      );
    }
  });

  it("sends no session and no sessions item at all (R1: release-health is off)", async () => {
    await reportHostileFailures();
    expect(items().filter((entry) => SESSION_TYPES.has(entry.type))).toEqual([]);
  });
});

describe("QA-5.3 AC-6 negative path: no DSN means no init and no envelope, with or without a release", () => {
  it.each([
    ["SENTRY_DSN unset", undefined],
    ["SENTRY_DSN empty", ""],
  ])("%s", async (_label, dsn) => {
    setEnvironment({ VERCEL_GIT_COMMIT_SHA: SHA });
    vi.stubEnv("SENTRY_DSN", dsn);
    await loadInitFile();
    expect(Sentry.getClient()).toBeUndefined();
    expect(recorded.optionsSeen).toHaveLength(0);
    await expect(reportHostileFailures()).resolves.toBeUndefined();
    expect(recorded.envelopes).toEqual([]);
  });
});

describe("QA-5.4 the options the project passes to init (AC-4, S3, R1)", () => {
  it("has exactly the allowed keys and the verbatim values, with nothing the environment can widen", async () => {
    setEnvironment({});
    vi.stubEnv("SENTRY_DSN", SYNTHETIC_DSN);
    await loadInitFile();
    const options = asRecord(recorded.optionsSeen[0]);
    expect(Object.keys(options).sort()).toEqual(
      [
        "beforeSend",
        "dataCollection",
        "debug",
        "dsn",
        "environment",
        "integrations",
        "spotlight",
      ].sort(),
    );
    expect(options["spotlight"]).toBe(false);
    expect(options["debug"]).toBe(false);
    expect(options["dsn"]).toBe(SYNTHETIC_DSN);
    expect(options["environment"]).toBe("ci");
    expect(asRecord(options["dataCollection"])).toMatchObject({
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
    });
  });

  it("the integrations function removes ProcessSession and the default Http integration and keeps the others", async () => {
    setEnvironment({});
    vi.stubEnv("SENTRY_DSN", SYNTHETIC_DSN);
    await loadInitFile();
    const integrations = asRecord(recorded.optionsSeen[0])["integrations"];
    expect(typeof integrations).toBe("function");
    const defaults = [{ name: "ProcessSession" }, { name: "Http" }, { name: "QaKept" }];
    const result = (integrations as (list: typeof defaults) => { name: string }[])(defaults);
    const names = result.map((entry) => entry.name);
    expect(names).not.toContain("ProcessSession");
    expect(names).toContain("QaKept");
    expect(names.filter((name) => name === "Http")).toHaveLength(1); // the one added with sessions: false
  });
});
