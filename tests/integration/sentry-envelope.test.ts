import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import type * as SentryModule from "@sentry/nextjs";
import ts from "typescript";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { asArray, asRecord, ROOT } from "../support/files";
import {
  intlServerModule,
  nextHeadersModule,
  nextNavigationModule,
  PASSWORD as VALID_PASSWORD,
  startQaApp,
  type QaApp,
} from "../support/qa-app";
import { scanSources, worthParsing, type ScannedFile } from "../support/sentry-contract-core";
import { readRepository } from "../support/sentry-snapshot";
import { descendants } from "../support/sentry-source";

// C54 (b), NUT-116 T7 (AC-5, AC-6, architecture section 8 "C54 (b) runtime proof"): the Sentry
// contract proven at run time. The project's real `init` options (read from the real
// `src/sentry.server.config.ts`) run with a stub transport, so nothing leaves the machine and every
// serialised envelope can be read. Synthetic data only (D-005): no real DSN, address or person.
//
//  1. AC-5: `registerAction` fails three ways (duplicate email, under-18 date of birth, forced server
//     error) with placeholder values; each failure is captured the way Next.js reports it
//     (`onRequestError`), and the WHOLE envelope holds no placeholder and none of the keys the
//     contract drops. No span or transaction is sent. Every runtime that has an `init` is covered.
//  2. AC-6, S6: with `SENTRY_TRACES_SAMPLE_RATE` and `SENTRY_SPOTLIGHT` set, the boot path refuses
//     and nothing starts (SEC-02: the `process.exit` stub is installed BEFORE the boot module is
//     imported and must still be the live one afterwards). With the env check bypassed (direct
//     `init`), `spotlight: false` and `debug: false` still hold.
//  3. AC-6, negative path: without a DSN there is no `init` and the app serves normally.

vi.mock("next/headers", () => nextHeadersModule());
vi.mock("next/headers.js", () => nextHeadersModule());
vi.mock("next/navigation", () => nextNavigationModule());
vi.mock("next-intl/server", () => intlServerModule());

/** The `transport` option of `init`: a function that makes the SDK's sender. */
type TransportFactory = NonNullable<
  NonNullable<Parameters<typeof SentryModule.init>[0]>["transport"]
>;

/** What the stub transport and the `init` wrapper record. Hoisted: `vi.mock` factories run first. */
const recorded = vi.hoisted(() => ({
  options: [] as Parameters<typeof SentryModule.init>[0][],
  envelopes: [] as unknown[],
}));

/** Replaces the SDK's network transport: every envelope is kept and none is sent. */
const stubTransport = vi.hoisted((): TransportFactory => () => ({
  send: (envelope: unknown) => {
    recorded.envelopes.push(envelope);
    return Promise.resolve({ statusCode: 200 });
  },
  flush: () => Promise.resolve(true),
}));

// The real `init` runs with the project's own options plus the stub transport. `transport` is never
// in `src/` (the tripwire refuses it); the test adds it here and keeps the options it was given.
vi.mock("@sentry/nextjs", async (importOriginal) => {
  const actual = await importOriginal<typeof SentryModule>();
  return {
    ...actual,
    init: (options: Parameters<typeof actual.init>[0]) => {
      recorded.options.push(options);
      return actual.init({ ...options, transport: stubTransport });
    },
  };
});

const Sentry = await import("@sentry/nextjs");

// Placeholders: none is a real person's value, and each must be absent from every envelope.
const PLACEHOLDER_DATE_OF_BIRTH = "2000-01-01";
const PLACEHOLDER_EMAIL = "user@example.test";
const PLACEHOLDER_PASSWORD = "PLACEHOLDER-NOT-A-SECRET-password-0001";
const PLACEHOLDER_COOKIE = "session=PLACEHOLDER-NOT-A-SECRET-cookie-0002";
const PLACEHOLDER_HEADER = "Bearer PLACEHOLDER-NOT-A-SECRET-header-0003";
const PLACEHOLDERS = [
  PLACEHOLDER_DATE_OF_BIRTH,
  PLACEHOLDER_EMAIL,
  PLACEHOLDER_PASSWORD,
  PLACEHOLDER_COOKIE,
  PLACEHOLDER_HEADER,
  // The same values, URL-encoded, as they would sit in a request path.
  encodeURIComponent(PLACEHOLDER_EMAIL),
];
const SYNTHETIC_DSN = "https://publickey@o0.ingest.example.test/1";
const REGISTER_INPUT = {
  username: "Sana_Probe",
  email: PLACEHOLDER_EMAIL,
  dateOfBirth: PLACEHOLDER_DATE_OF_BIRTH,
  password: PLACEHOLDER_PASSWORD,
};

/** Keys the contract drops from every event (architecture section 8 S4; AC-5). */
const DROPPED_KEYS = [
  "request",
  "user",
  "contexts",
  "extra",
  "breadcrumbs",
  "vars",
  "server_name",
  "modules",
];
/** Envelope item types that would mean a span, transaction, log or metric left the process (S5). */
const SPAN_LIKE_ITEMS = new Set(["transaction", "span", "log", "metric", "profile", "statsd"]);

/** The runtimes that have a Sentry `init` and the init file of each. A second file fails until covered. */
const COVERED_INITS: Readonly<Record<string, string>> = { "src/sentry.server.config.ts": "nodejs" };

/** True when the file calls the SDK's `init`: a named import of it, or `<namespace>.init`. */
function callsInit({ imports, tree }: ScannedFile): boolean {
  if (imports.named.some((name) => name.imported === "init")) return true;
  for (const node of descendants(tree)) {
    if (
      ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      imports.namespaces.has(node.expression.text) &&
      node.name.text === "init"
    ) {
      return true;
    }
  }
  return false;
}

/** The `exit` property itself, read as a value: the tests compare the function, never call it unbound. */
function exitOf(target: NodeJS.Process): NodeJS.Process["exit"] {
  // eslint-disable-next-line @typescript-eslint/unbound-method -- identity of the function is the point
  return target.exit;
}

/** What a stubbed `process.exit` throws, as the real one ends the process. */
class ExitCalled extends Error {
  readonly code: number | undefined;

  constructor(code?: number) {
    super("process.exit was called");
    this.code = code;
  }
}

/** A `process.exit` that does nothing: what a patched boot module would install. */
// cast: `never` is the real signature's promise that it does not return; this one deliberately breaks it.
const noOpExit: typeof process.exit = () => undefined as never;

function makeExitStub(): ReturnType<typeof vi.fn<(code?: number) => never>> {
  return vi.fn((code?: number): never => {
    throw new ExitCalled(code);
  });
}

/**
 * SEC-02: after a refused boot, the live `globalThis.process.exit` is still the stub (identity, read
 * now), the stub was called with exactly 1, and no Sentry client exists.
 */
function expectBootRefused(stub: ReturnType<typeof makeExitStub>): void {
  expect(exitOf(globalThis.process)).toBe(stub);
  expect(stub).toHaveBeenCalledExactlyOnceWith(1);
  expect(Sentry.getClient()).toBeUndefined();
}

let app: QaApp;

beforeAll(async () => {
  app = await startQaApp({ extraEnv: { SENTRY_DSN: SYNTHETIC_DSN } });
}, 120_000);

afterAll(async () => {
  await app.stop();
});

/**
 * Variables the SDK reads to guess a release (`GITHUB_SHA` in CI, `VERCEL_GIT_COMMIT_SHA` on the host). With a
 * release known the SDK also sends release-health `session` envelopes (see the test at the end of AC-5), so the
 * AC-5 cases clear them and assert `event` items only, whatever machine runs them.
 */
const AMBIENT_RELEASE_VARIABLES = ["GITHUB_SHA", "VERCEL_GIT_COMMIT_SHA"] as const;

beforeEach(() => {
  recorded.options.length = 0;
  recorded.envelopes.length = 0;
  for (const name of AMBIENT_RELEASE_VARIABLES) vi.stubEnv(name, "");
});

afterEach(async () => {
  await Sentry.close();
  vi.useRealTimers();
  vi.restoreAllMocks();
  // Back to the clean environment of `beforeAll` (a DSN, no `SENTRY_*` variable besides it).
  for (const name of [
    "SENTRY_TRACES_SAMPLE_RATE",
    "SENTRY_SPOTLIGHT",
    "SENTRY_DEBUG",
    "NEXT_RUNTIME",
  ]) {
    vi.stubEnv(name, undefined);
  }
  vi.stubEnv("SENTRY_DSN", SYNTHETIC_DSN);
});

/** Loads the real init file fresh, after the environment is set. */
async function loadInitFile(): Promise<void> {
  vi.resetModules();
  await import("../../src/sentry.server.config");
}

/** Every key at any depth of a parsed value. */
function allKeys(value: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value as unknown[]) allKeys(item, found);
  } else if (typeof value === "object" && value !== null) {
    for (const [key, child] of Object.entries(value)) {
      found.add(key);
      allKeys(child, found);
    }
  }
  return found;
}

/** The item type of each item of one serialised envelope (`[headers, [[itemHeaders, payload], ...]]`). */
function itemTypes(envelope: unknown): string[] {
  const [, items] = asArray(envelope);
  return asArray(items).map((item) => {
    const [itemHeaders] = asArray(item);
    const type = asRecord(itemHeaders)["type"];
    if (typeof type !== "string") throw new Error("an envelope item has no type");
    return type;
  });
}

/** The event payloads (`type: "event"`) of every recorded envelope. */
function eventPayloads(): Record<string, unknown>[] {
  return recorded.envelopes.flatMap((envelope) => {
    const [, items] = asArray(envelope);
    return asArray(items).flatMap((item) => {
      const [itemHeaders, payload] = asArray(item);
      return asRecord(itemHeaders)["type"] === "event" ? [asRecord(payload)] : [];
    });
  });
}

/** Sends one failure to Sentry the way Next.js does (`onRequestError`), then drains the stub. */
async function reportFailure(error: unknown): Promise<void> {
  vi.resetModules();
  const { onRequestError } = await import("../../src/instrumentation");
  onRequestError(
    error,
    {
      path: `/register?email=${encodeURIComponent(PLACEHOLDER_EMAIL)}&dob=${PLACEHOLDER_DATE_OF_BIRTH}`,
      method: "POST",
      headers: {
        cookie: PLACEHOLDER_COOKIE,
        authorization: PLACEHOLDER_HEADER,
        "x-forwarded-for": "203.0.113.5",
      },
    },
    {
      routerKind: "App Router",
      routePath: "/register",
      routeType: "action",
    },
  );
  await Sentry.flush(5000);
}

/** The assertions every envelope of AC-5 must pass. */
function expectCleanEnvelopes(expectedEvents: number): void {
  expect(eventPayloads()).toHaveLength(expectedEvents);
  expect(recorded.envelopes.map(itemTypes), "item types of the recorded envelopes").toHaveLength(
    expectedEvents,
  );
  for (const envelope of recorded.envelopes) {
    const text = JSON.stringify(envelope);
    for (const placeholder of PLACEHOLDERS) expect(text).not.toContain(placeholder);
    // The cookie and header NAMES must not travel either (no request, no headers).
    expect(text.toLowerCase()).not.toContain("cookie");
    expect(text.toLowerCase()).not.toContain("authorization");
    expect(text).not.toContain("x-forwarded-for");
    const keys = allKeys(envelope);
    for (const key of DROPPED_KEYS) expect(keys, `key "${key}" in an envelope`).not.toContain(key);
    for (const type of itemTypes(envelope)) {
      expect(SPAN_LIKE_ITEMS.has(type), `an envelope item of type ${type}`).toBe(false);
      expect(type).toBe("event");
    }
  }
}

describe("AC-5: no personal data in a Sentry envelope (C54 (b))", () => {
  beforeEach(async () => {
    await loadInitFile();
    expect(recorded.options).toHaveLength(1);
  });

  it("initialises with the project's real options: restrictive dataCollection, scrubbing hook, no sidecar", async () => {
    const options = asRecord(recorded.options[0]);
    expect(options["dsn"]).toBe(SYNTHETIC_DSN);
    // The same module instance the init file imported (the registry was reset just before it).
    const { scrubSentryEvent } = await import("../../src/server/log/sentry-scrub");
    expect(options["beforeSend"]).toBe(scrubSentryEvent);
    expect(options["spotlight"]).toBe(false);
    expect(options["debug"]).toBe(false);
    expect(options["dataCollection"]).toEqual({
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
      frameContextLines: 5,
    });
    for (const key of ["tracesSampleRate", "tracesSampler", "transport", "sendDefaultPii"]) {
      expect(Object.keys(options)).not.toContain(key);
    }
    expect(Sentry.getClient()).toBeDefined();
  });

  it("duplicate email: the CONFLICT answer is generic and the real Prisma error is sent as REDACTED", async () => {
    const first = await app.register({ ...REGISTER_INPUT, username: "Sana_Probe_1" });
    expect(first).toEqual({ redirect: "/diary" });
    const second = await app.register({ ...REGISTER_INPUT, username: "Sana_Probe_2" });
    expect(second).toMatchObject({ ok: false, error: { code: "CONFLICT" } });

    // The database's own refusal of the same email: a real Prisma error whose message echoes the call.
    const prismaError: unknown = await app.db.appUser
      .create({
        data: {
          id: "probe-duplicate",
          name: "Sana_Probe_3",
          email: PLACEHOLDER_EMAIL,
          username: "sana_probe_3",
          displayUsername: "Sana_Probe_3",
        },
      })
      .catch((error: unknown) => error);
    if (!(prismaError instanceof Error)) throw new Error("the duplicate email was accepted");
    expect(prismaError.message).toContain("Unique constraint");

    await reportFailure(prismaError);

    expectCleanEnvelopes(1);
    const [payload] = eventPayloads();
    const values = asArray(asRecord(asRecord(payload)["exception"])["values"]).map(asRecord);
    expect(values.map((value) => value["value"])).toEqual(["REDACTED"]);
  });

  it("under-18 date of birth: the block answer is the only one, and an error that echoes the date is sent as REDACTED", async () => {
    // The clock makes the placeholder date an under-18 one (born 2000, today 2010).
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2010-06-01T12:00:00Z"));
    const answer = await app.register({ ...REGISTER_INPUT, username: "Sana_Probe_4" });
    expect(answer).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
    vi.useRealTimers();

    await reportFailure(
      new Error(`invalid dateOfBirth ${PLACEHOLDER_DATE_OF_BIRTH} for ${PLACEHOLDER_EMAIL}`),
    );

    expectCleanEnvelopes(1);
    const [payload] = eventPayloads();
    const values = asArray(asRecord(asRecord(payload)["exception"])["values"]).map(asRecord);
    expect(values.map((value) => value["value"])).toEqual(["REDACTED"]);
  });

  it("forced server error: registerAction throws with all three placeholders and the envelope holds none", async () => {
    vi.spyOn(app.authService, "registerUser").mockRejectedValue(
      new Error(
        `register failed for ${PLACEHOLDER_EMAIL} born ${PLACEHOLDER_DATE_OF_BIRTH} password ${PLACEHOLDER_PASSWORD}`,
      ),
    );
    const failure: unknown = await app.actions
      .registerAction({ ...REGISTER_INPUT, username: "Sana_Probe_5" })
      .catch((error: unknown) => error);
    if (!(failure instanceof Error)) throw new Error("registerAction did not throw");
    expect(failure.message).toContain(PLACEHOLDER_PASSWORD);

    await reportFailure(failure);

    expectCleanEnvelopes(1);
    expect(JSON.stringify(recorded.envelopes)).toContain("REDACTED");
  });

  it("sends no span, transaction, log or metric even after real work and a flush", async () => {
    await app.register({
      ...REGISTER_INPUT,
      username: "Sana_Probe_6",
      email: "other@example.test",
    });
    await reportFailure(new Error("DEV_FAIL_PROBE"));
    await Sentry.flush(2000);
    for (const envelope of recorded.envelopes) {
      for (const type of itemTypes(envelope)) expect(SPAN_LIKE_ITEMS.has(type)).toBe(false);
    }
  });

  it("a fixed code survives, so an alert can still tell failures apart", async () => {
    await reportFailure(Object.assign(new Error("DEV_FAIL_PROBE"), { name: "Error" }));
    expectCleanEnvelopes(1);
    expect(JSON.stringify(recorded.envelopes)).toContain("DEV_FAIL_PROBE");
  });
});

describe("AC-5, release health: what the SDK adds when a release is known", () => {
  const RELEASE = "0123456789abcdef0123456789abcdef01234567";
  // Keys the SDK's session payload may hold (@sentry/core `SerializedSession`); `did` (user id) is not one.
  const SESSION_KEYS = new Set([
    "sid",
    "init",
    "started",
    "timestamp",
    "status",
    "errors",
    "duration",
    "attrs",
    "abnormal_mechanism",
  ]);
  const SESSION_ATTRS = new Set(["release", "environment"]);

  it("with a release known the only extra envelopes are sessions that carry no personal data (finding for the architect)", async () => {
    vi.stubEnv("GITHUB_SHA", RELEASE);
    await loadInitFile();
    await reportFailure(new Error("DEV_FAIL_PROBE"));

    const events = recorded.envelopes.filter((envelope) => itemTypes(envelope).includes("event"));
    const others = recorded.envelopes.filter((envelope) => !itemTypes(envelope).includes("event"));
    expect(events).toHaveLength(1);
    expect(others.length, "release-health sessions the SDK sends").toBeGreaterThan(0);

    for (const envelope of others) {
      const types = itemTypes(envelope);
      expect(types, "item types of a non-event envelope").toEqual(["session"]);
      const text = JSON.stringify(envelope);
      for (const placeholder of PLACEHOLDERS) expect(text).not.toContain(placeholder);
      const [, items] = asArray(envelope);
      const [, payload] = asArray(asArray(items)[0]);
      // As sent: the SDK lists `did`, `ip_address` and `user_agent` with undefined values, which JSON drops.
      const session = asRecord(JSON.parse(JSON.stringify(payload)));
      for (const key of Object.keys(session))
        expect(SESSION_KEYS, `session key "${key}"`).toContain(key);
      for (const key of Object.keys(asRecord(session["attrs"]))) {
        expect(SESSION_ATTRS, `session attrs key "${key}"`).toContain(key);
      }
    }
  });
});

describe("every runtime that has an init is covered (AC-5)", () => {
  it("finds exactly the init files this test covers: a second init file fails until it is covered", () => {
    const found = scanSources(readRepository(ROOT).files, worthParsing([]))
      .filter((scanned) => scanned.file.path.startsWith("src/") && callsInit(scanned))
      .map((scanned) => scanned.file.path)
      .sort();
    expect(found).toEqual(Object.keys(COVERED_INITS).sort());
  });
});

describe("AC-6, S6: the environment cannot widen the contract", () => {
  let sidecar: Server;
  let sidecarRequests = 0;
  let sidecarUrl = "";

  beforeAll(async () => {
    sidecar = createServer((_request, response) => {
      sidecarRequests += 1;
      response.end();
    });
    await new Promise<void>((resolve) => sidecar.listen(0, "127.0.0.1", resolve));
    sidecarUrl = `http://127.0.0.1:${String((sidecar.address() as AddressInfo).port)}/stream`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) =>
      sidecar.close(() => {
        resolve();
      }),
    );
  });

  beforeEach(() => {
    sidecarRequests = 0;
  });

  it("boot refuses SENTRY_TRACES_SAMPLE_RATE and SENTRY_SPOTLIGHT, keeps its process.exit stub and starts no client (SEC-02)", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs"); // `register()` returns at once on any other runtime
    vi.stubEnv("SENTRY_TRACES_SAMPLE_RATE", "1");
    vi.stubEnv("SENTRY_SPOTLIGHT", sidecarUrl);
    const logged: string[] = [];
    vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
      logged.push(args.map(String).join(" "));
    });

    // (1) The stub goes in BEFORE the boot module is imported, so a patch that module makes to
    // `process.exit` at import time would replace it and be caught below. It throws, as the real
    // exit ends the process, so `register()` cannot go on to import the init file.
    const realProcess = globalThis.process;
    const realExit = exitOf(realProcess);
    const exitStub = makeExitStub();
    realProcess.exit = exitStub;
    try {
      vi.resetModules();
      const { register } = await import("../../src/instrumentation");
      // (2) The real `register()` refuses the environment.
      await expect(register()).rejects.toBeInstanceOf(ExitCalled);
      // (3) The live `globalThis.process.exit`, read now, is still the stub; it was called with 1.
      expectBootRefused(exitStub);
    } finally {
      // (4) Restore, even when an assertion above failed.
      globalThis.process = realProcess;
      realProcess.exit = realExit;
    }
    expect(exitOf(globalThis.process)).toBe(realExit);

    const message = logged.join("\n");
    expect(message).toContain("SENTRY_TRACES_SAMPLE_RATE");
    expect(message).toContain("SENTRY_SPOTLIGHT");
    expect(message).not.toContain(sidecarUrl);
    expect(recorded.options).toHaveLength(0);
    expect(recorded.envelopes).toHaveLength(0);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(sidecarRequests).toBe(0);
  });

  describe("the SEC-02 check cannot be blinded", () => {
    function withStub(run: (stub: ReturnType<typeof makeExitStub>) => void): void {
      const realProcess = globalThis.process;
      const realExit = exitOf(realProcess);
      const stub = makeExitStub();
      realProcess.exit = stub;
      try {
        run(stub);
      } finally {
        globalThis.process = realProcess;
        realProcess.exit = realExit;
      }
    }

    it("accepts the stub that was called once with 1 and left in place", () => {
      withStub((stub) => {
        expect(() => stub(1)).toThrow(ExitCalled);
        expect(() => {
          expectBootRefused(stub);
        }).not.toThrow();
      });
    });

    it("fails when a boot module replaced process.exit after the stub went in", () => {
      withStub((stub) => {
        expect(() => stub(1)).toThrow(ExitCalled);
        globalThis.process.exit = noOpExit;
        expect(() => {
          expectBootRefused(stub);
        }).toThrow();
      });
    });

    it("fails when the process global itself was replaced by a copy with a no-op exit", () => {
      withStub((stub) => {
        expect(() => stub(1)).toThrow(ExitCalled);
        globalThis.process = Object.assign(Object.create(globalThis.process) as NodeJS.Process, {
          exit: noOpExit,
        });
        expect(() => {
          expectBootRefused(stub);
        }).toThrow();
      });
    });

    it("fails when the exit was called with another code, or not at all", () => {
      withStub((stub) => {
        expect(() => {
          expectBootRefused(stub);
        }).toThrow();
        expect(() => stub(0)).toThrow(ExitCalled);
        expect(() => {
          expectBootRefused(stub);
        }).toThrow();
      });
    });
  });

  it("with the env check bypassed (direct init), spotlight: false and debug: false hold", async () => {
    await loadInitFile();
    const options = recorded.options[0];
    if (options === undefined) throw new Error("the init file did not call init");
    await Sentry.close();
    recorded.envelopes.length = 0;

    vi.stubEnv("SENTRY_SPOTLIGHT", sidecarUrl);
    vi.stubEnv("SENTRY_DEBUG", "true");
    const output: string[] = [];
    for (const method of ["log", "info", "warn", "error", "debug"] as const) {
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        output.push(args.map(String).join(" "));
      });
    }

    // The project's own options, straight to `init`: the environment check is not on this path.
    Sentry.init(options);
    const client = Sentry.getClient();
    const effective = asRecord(client?.getOptions());
    expect(effective["spotlight"]).toBe(false);
    expect(effective["debug"]).toBe(false);
    expect(client?.getIntegrationByName("Spotlight")).toBeUndefined();

    Sentry.captureException(new Error("DEV_FAIL_PROBE"));
    await Sentry.flush(2000);
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(sidecarRequests).toBe(0);
    expect(recorded.envelopes).toHaveLength(1);
    expect(output.filter((line) => line.includes("Sentry Logger"))).toEqual([]);
    expect(JSON.stringify(recorded.envelopes)).not.toContain(sidecarUrl);
  });
});

describe("AC-6, negative path: no DSN, no init, the app serves normally", () => {
  it("loads the init file without calling init and leaves no client", async () => {
    vi.stubEnv("SENTRY_DSN", undefined);
    await loadInitFile();
    expect(recorded.options).toHaveLength(0);
    expect(Sentry.getClient()).toBeUndefined();
  });

  it("boots cleanly and answers a register request", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.stubEnv("SENTRY_DSN", undefined);
    vi.resetModules();
    const { register } = await import("../../src/instrumentation");
    await expect(register()).resolves.toBeUndefined();
    expect(Sentry.getClient()).toBeUndefined();

    const answer = await app.register({
      username: "Sana_Probe_7",
      email: "seventh@example.test",
      dateOfBirth: PLACEHOLDER_DATE_OF_BIRTH,
      password: VALID_PASSWORD,
    });
    expect(answer).toEqual({ redirect: "/diary" });
    expect(recorded.envelopes).toHaveLength(0);
  });
});
