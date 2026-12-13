import http from "node:http";
import https from "node:https";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import messages from "../../../src/messages/en.json";
import type { EmailMessage, OutboxStore } from "../../../src/server/email";
import { ADDR, BODY, FROM, KEY, MESSAGE, SENTINELS, SUBJECT, captureLogs } from "./capture";
import type { LogCapture } from "./capture";

// NUT-13 QA acceptance, black box through `createEmailSender` with the REAL outbox and Resend
// adapters. Only two things are replaced: the Resend SDK (module mock, no network ever) and the
// outbox store (an in-memory recorder). Design cases AC1-02, AC1-08, AC1-11, AC2-01..05, AC3-01..09,
// AC5-03, AC6-01..10, AC6-13.

const sdk = vi.hoisted(() => ({
  constructed: [] as string[],
  send: vi.fn<(p: unknown) => unknown>(),
}));
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: (payload: unknown) => sdk.send(payload) };
    constructor(key: string) {
      sdk.constructed.push(key);
    }
  },
}));

type Transport = "outbox" | "resend";
type AppEnv = "local" | "ci" | "preview";

async function sender(transport: Transport, appEnv: AppEnv, store: OutboxStore) {
  const { createEmailSender } = await import("../../../src/server/email");
  return createEmailSender(
    transport === "outbox"
      ? { APP_ENV: appEnv, EMAIL_TRANSPORT: "outbox" }
      : { APP_ENV: appEnv, EMAIL_TRANSPORT: "resend", RESEND_API_KEY: KEY, EMAIL_FROM: FROM },
    store,
  );
}

function recorder(
  failWith?: () => Error,
): OutboxStore & { rows: EmailMessage[]; attempts: number } {
  const rows: EmailMessage[] = [];
  const state = { rows, attempts: 0 };
  return Object.assign(state, {
    add: (message: EmailMessage) => {
      state.attempts += 1;
      if (failWith !== undefined) return Promise.reject(failWith());
      rows.push(message);
      return Promise.resolve();
    },
  });
}

// The point of these cases: a provider or HTTP library that rejects with something that is not an Error.
const rejectWith = (value: unknown): Promise<never> =>
  Promise.resolve().then(() => {
    throw value;
  });

const SENT = { data: { id: "stub-id-1" }, error: null, headers: {} };
let logs: LogCapture;
let unhandled: unknown[];
const onUnhandled = (reason: unknown): void => {
  unhandled.push(reason);
};

beforeEach(() => {
  sdk.constructed.length = 0;
  sdk.send.mockReset();
  sdk.send.mockResolvedValue(SENT);
  unhandled = [];
  process.on("unhandledRejection", onUnhandled);
  logs = captureLogs();
});
afterEach(() => {
  process.off("unhandledRejection", onUnhandled);
  logs.restore();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function expectClean(text: string): void {
  for (const sentinel of SENTINELS) expect(text, `leaked ${sentinel}`).not.toContain(sentinel);
}

describe("decision table D1..D6 (AC1-01, AC2-04, AC3-01, AC5-03)", () => {
  const TABLE: readonly [Transport, AppEnv, number, number][] = [
    ["outbox", "local", 0, 1],
    ["outbox", "ci", 0, 1],
    ["outbox", "preview", 0, 1],
    ["resend", "local", 1, 0],
    ["resend", "ci", 1, 0],
    ["resend", "preview", 1, 1],
  ];
  it.each(TABLE)("AC3-01 %s on %s: %i SDK call(s), %i outbox row(s)", async (t, e, calls, rows) => {
    const store = recorder();
    const result = await (await sender(t, e, store)).send(MESSAGE);
    expect(result).toEqual({ ok: true, data: null });
    expect(sdk.send).toHaveBeenCalledTimes(calls);
    expect(store.rows).toHaveLength(rows);
    // Positive twin of the negative rows: the same helper writes a row when the gate is open.
    if (rows === 1) expect(store.rows[0]).toEqual(MESSAGE);
    // AC2-04: resend off preview never touches the store at all, not even a failed attempt.
    if (t === "resend" && e !== "preview") expect(store.attempts).toBe(0);
    expect(sdk.constructed).toHaveLength(calls === 0 ? 0 : 1);
  });

  it("AC3-02 D3: 50 parallel distinct messages give exactly 50 rows (no second writer)", async () => {
    const store = recorder();
    const s = await sender("outbox", "preview", store);
    const results = await Promise.all(
      Array.from({ length: 50 }, (_x, i) => s.send({ ...MESSAGE, subject: `m${String(i)}` })),
    );
    expect(results.every((r) => r.ok)).toBe(true);
    expect(store.rows).toHaveLength(50);
    expect(new Set(store.rows.map((r) => r.subject)).size).toBe(50);
  });

  it("AC3-03 identical content twice is two messages (D3: 2 rows; D6: 2 SDK calls and 2 rows)", async () => {
    const a = recorder();
    const sa = await sender("outbox", "preview", a);
    await sa.send(MESSAGE);
    await sa.send(MESSAGE);
    expect(a.rows).toHaveLength(2);
    const b = recorder();
    const sb = await sender("resend", "preview", b);
    await sb.send(MESSAGE);
    await sb.send(MESSAGE);
    expect(sdk.send).toHaveBeenCalledTimes(2);
    expect(b.rows).toHaveLength(2);
  });

  it("AC3-04 the preview copy equals the message (not redacted or truncated), at the 20,000-character limit", async () => {
    const store = recorder();
    // Round 2 (A3): the body limit is 20,000 characters, so the longest legal message is the one copied.
    const long = { ...MESSAGE, text: `${BODY}\n${"y".repeat(20_000 - BODY.length - 1)}` };
    expect(long.text).toHaveLength(20_000);
    const result = await (await sender("resend", "preview", store)).send(long);
    expect(result.ok).toBe(true);
    expect(store.rows[0]).toEqual(long);
  });

  it("AC3-04 a body of 20,001 characters is refused before the provider and before the copy", async () => {
    const store = recorder();
    const result = await (
      await sender("resend", "preview", store)
    ).send({ ...MESSAGE, text: "y".repeat(20_001) });
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
    expect(sdk.send).not.toHaveBeenCalled();
    expect(store.attempts).toBe(0);
  });

  it("AC3-08 only APP_ENV decides the copy: NODE_ENV, VERCEL_ENV and CI have no effect", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("CI", "true");
    const store = recorder();
    await (await sender("resend", "ci", store)).send(MESSAGE);
    expect(store.rows).toHaveLength(0);
    vi.unstubAllEnvs();
  });
});

describe("AC1-02 and AC1-11: nothing leaves the app in outbox mode", () => {
  it("never constructs the SDK and never makes an HTTP request", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("no network"));
    const httpSpy = vi.spyOn(http, "request");
    const httpsSpy = vi.spyOn(https, "request");
    const store = recorder();
    const s = await sender("outbox", "preview", store);
    for (let i = 0; i < 5; i++) await s.send(MESSAGE);
    expect(sdk.constructed).toHaveLength(0);
    expect(sdk.send).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(httpSpy).not.toHaveBeenCalled();
    expect(httpsSpy).not.toHaveBeenCalled();
  });

  it("AC1-11 importing the email modules with an unusable environment neither throws nor builds anything", async () => {
    vi.resetModules();
    for (const name of [
      "APP_ENV",
      "EMAIL_TRANSPORT",
      "DATABASE_URL",
      "DATABASE_URL_UNPOOLED",
      "RESEND_API_KEY",
    ]) {
      vi.stubEnv(name, "");
    }
    await import("../../../src/server/email");
    await import("../../../src/server/services/email");
    expect(sdk.constructed).toHaveLength(0);
    vi.unstubAllEnvs();
  });
});

describe("AC2 the Resend adapter against the SDK stub", () => {
  it("AC2-01 payload has exactly from, to, subject, text and never the API key", async () => {
    const s = await sender("resend", "ci", recorder());
    expect(await s.send(MESSAGE)).toEqual({ ok: true, data: null });
    expect(sdk.constructed).toEqual([KEY]);
    expect(sdk.send).toHaveBeenCalledTimes(1);
    const payload = sdk.send.mock.calls[0]?.[0];
    expect(Object.keys(payload as object).sort()).toEqual(["from", "subject", "text", "to"]);
    expect(payload).toEqual({ from: FROM, to: ADDR, subject: SUBJECT, text: BODY });
    expect(JSON.stringify(payload)).not.toContain(KEY);
  });

  it("AC2-02 from is EMAIL_FROM verbatim, for a named and a bare sender", async () => {
    const { createEmailSender } = await import("../../../src/server/email");
    for (const from of [FROM, "noreply@example.test"]) {
      sdk.send.mockClear();
      const s = createEmailSender(
        { APP_ENV: "ci", EMAIL_TRANSPORT: "resend", RESEND_API_KEY: KEY, EMAIL_FROM: from },
        recorder(),
      );
      await s.send(MESSAGE);
      expect((sdk.send.mock.calls[0]?.[0] as { from: string }).from).toBe(from);
    }
  });

  it.each(["delivered+tester1@resend.dev", "delivered@resend.dev", "bounced@resend.dev"])(
    "AC2-03 Resend test recipient %s passes validation",
    async (to) => {
      const s = await sender("resend", "ci", recorder());
      expect((await s.send({ ...MESSAGE, to })).ok).toBe(true);
    },
  );

  it("AC2-05 the SDK client is created once per process sender, not per call", async () => {
    const s = await sender("resend", "ci", recorder());
    for (let i = 0; i < 10; i++) await s.send(MESSAGE);
    expect(sdk.constructed).toHaveLength(1);
    expect(sdk.send).toHaveBeenCalledTimes(10);
  });
});

describe("AC1-08 port validation: nothing is stored or sent for a bad message", () => {
  const BAD_TO = [
    "abc",
    "a@b",
    "a@@b.test",
    "a b@example.test",
    "a@example.test, c@example.test",
    '"X" <a@example.test>',
    "",
    "   ",
    "a@example.test\r\nBcc: x@example.test",
    "a@example.test\nBcc: x@example.test",
    "a@example.test\u0000",
    `${"a".repeat(250)}@example.test`,
  ];
  const combos: readonly [Transport, AppEnv][] = [
    ["outbox", "local"],
    ["resend", "ci"],
    ["resend", "preview"],
  ];
  it.each(BAD_TO.flatMap((to) => combos.map(([t, e]) => [to, t, e] as const)))(
    "rejects to=%j under %s/%s with VALIDATION, no row, no SDK call",
    async (to, t, e) => {
      const store = recorder();
      const result = await (await sender(t, e, store)).send({ ...MESSAGE, to });
      expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
      expect(store.attempts).toBe(0);
      expect(sdk.send).not.toHaveBeenCalled();
      expect(JSON.stringify(result)).not.toContain("Bcc");
    },
  );

  it.each([
    "Hello\r\nBcc: x@example.test",
    "Hello\nworld",
    "Hello\rworld",
    "Tab\there",
    "a\u0000b",
    "x".repeat(999),
  ])("rejects subject %j", async (subject) => {
    const store = recorder();
    const result = await (await sender("resend", "preview", store)).send({ ...MESSAGE, subject });
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
    expect(store.attempts).toBe(0);
    expect(sdk.send).not.toHaveBeenCalled();
  });

  it.each(["ana@example.test", "a+b@example.test", "delivered+tester1@resend.dev"])(
    "accepts the valid address %s",
    async (to) => {
      expect((await (await sender("outbox", "ci", recorder())).send({ ...MESSAGE, to })).ok).toBe(
        true,
      );
    },
  );

  it("AC1-08 observations recorded: empty subject, empty text and a 998-character subject", async () => {
    const outcome: Record<string, boolean> = {};
    for (const [name, patch] of [
      ["emptySubject", { subject: "" }],
      ["emptyText", { text: "" }],
      ["subject998", { subject: "s".repeat(998) }],
    ] as const) {
      outcome[name] = (
        await (await sender("outbox", "ci", recorder())).send({ ...MESSAGE, ...patch })
      ).ok;
    }
    // Not specified by the story; the values are reported in the test report.
    expect(outcome).toEqual({ emptySubject: false, emptyText: false, subject998: true });
  });
});

describe("AC6 failure handling (negative)", () => {
  const providerError = (statusCode: number | null, name = "some_error", headers: object = {}) => ({
    data: null,
    error: { name, statusCode, message: `provider says ${ADDR} ${SUBJECT} ${KEY}` },
    headers,
  });

  it.each([
    [429, "rate_limit_exceeded"],
    [429, "daily_quota_exceeded"],
    [429, "monthly_quota_exceeded"],
  ])("AC6-01 %i %s gives RATE_LIMITED with a positive integer retryAfter", async (status, name) => {
    sdk.send.mockResolvedValue(providerError(status, name));
    const result = await (await sender("resend", "ci", recorder())).send(MESSAGE);
    expect(result).toMatchObject({
      ok: false,
      error: { code: "RATE_LIMITED", message: messages.Email.rateLimited },
    });
    if (!result.ok) {
      expect(Number.isInteger(result.error.retryAfter)).toBe(true);
      expect(result.error.retryAfter).toBeGreaterThan(0);
    }
    expect(logs.count()).toBeGreaterThan(0);
    expectClean(logs.text() + JSON.stringify(result));
  });

  it.each([
    [400, "invalid_parameter"],
    [401, "invalid_api_key"],
    [401, "missing_api_key"],
    [403, "restricted_api_key"],
    [403, "invalid_from_address"],
    [404, "not_found"],
    [422, "validation_error"],
    [500, "application_error"],
    [502, "bad_gateway"],
    [503, "service_unavailable"],
    [null, "network_error"],
  ])("AC6-01 %s %s gives ok:false, INTERNAL and the fixed safe message", async (status, name) => {
    sdk.send.mockResolvedValue(providerError(status, name));
    const result = await (await sender("resend", "ci", recorder())).send(MESSAGE);
    expect(result).toEqual({
      ok: false,
      error: { code: "INTERNAL", message: messages.Email.sendFailed },
    });
    expect(logs.count()).toBeGreaterThan(0);
    expectClean(logs.text() + JSON.stringify(result));
  });

  it.each([
    [
      "sync throw",
      () => {
        throw new Error(`boom ${ADDR} ${KEY}`);
      },
    ],
    ["reject Error", () => Promise.reject(new Error(`ECONNRESET ${ADDR}`))],
    ["reject TypeError", () => Promise.reject(new TypeError(`fetch failed ${SUBJECT}`))],
    ["reject string", () => rejectWith(`${KEY} ${BODY}`)],
    ["reject undefined", () => rejectWith(undefined)],
    [
      "reject object with request",
      () => rejectWith({ request: { headers: { Authorization: `Bearer ${KEY}` } }, message: ADDR }),
    ],
    [
      "reject error with cause",
      () => Promise.reject(new Error("outer", { cause: new Error(`${ADDR} ${KEY}`) })),
    ],
  ])("AC6-02 %s resolves to ok:false, never throws, leaks nothing", async (_name, impl) => {
    sdk.send.mockImplementation(impl);
    const result = await (await sender("resend", "preview", recorder())).send(MESSAGE);
    expect(result).toEqual({
      ok: false,
      error: { code: "INTERNAL", message: messages.Email.sendFailed },
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(unhandled).toEqual([]);
    expect(logs.count()).toBeGreaterThan(0);
    expectClean(logs.text() + JSON.stringify(result));
  });

  it("AC6-03 a stub that never settles ends in an error Result after 10 s, with no timer left", async () => {
    vi.useFakeTimers();
    let late: (value: unknown) => void = () => undefined;
    sdk.send.mockReturnValue(new Promise((resolve) => (late = resolve)));
    const pending = (await sender("resend", "ci", recorder())).send(MESSAGE);
    await vi.advanceTimersByTimeAsync(9_999);
    let settled = false;
    void pending.then(() => (settled = true));
    await vi.advanceTimersByTimeAsync(0);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await pending).toEqual({
      ok: false,
      error: { code: "INTERNAL", message: messages.Email.sendFailed },
    });
    expect(vi.getTimerCount()).toBe(0);
    const before = logs.count();
    late(SENT);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(logs.count()).toBe(before);
    expect(unhandled).toEqual([]);
    expectClean(logs.text());
  });

  it("AC3-05 D6: a provider that never settles still leaves the copy, after the timeout", async () => {
    vi.useFakeTimers();
    sdk.send.mockReturnValue(new Promise(() => undefined));
    const store = recorder();
    const pending = (await sender("resend", "preview", store)).send(MESSAGE);
    await vi.advanceTimersByTimeAsync(10_000);
    expect((await pending).ok).toBe(false);
    expect(store.rows).toEqual([MESSAGE]);
  });

  it.each([
    ["null/null", { data: null, error: null }],
    ["undefined", undefined],
    ["empty object", {}],
    ["empty data", { data: {} }],
    ["null", null],
    ["string", "ok"],
  ])(
    "AC6-04 malformed SDK result (%s) is a failure or, for a data object, success",
    async (name, value) => {
      sdk.send.mockResolvedValue(value);
      const result = await (await sender("resend", "ci", recorder())).send(MESSAGE);
      // Recorded behaviour: success needs error empty AND a data object.
      expect(result.ok).toBe(name === "empty data");
    },
  );

  it("AC6-09 fail, fail, success gives false, false, true with no sticky state", async () => {
    sdk.send
      .mockResolvedValueOnce(providerError(500))
      .mockRejectedValueOnce(new Error("x"))
      .mockResolvedValueOnce(SENT);
    const s = await sender("resend", "ci", recorder());
    const seen = [
      (await s.send(MESSAGE)).ok,
      (await s.send(MESSAGE)).ok,
      (await s.send(MESSAGE)).ok,
    ];
    expect(seen).toEqual([false, false, true]);
    expect(sdk.send).toHaveBeenCalledTimes(3);
  });

  it("AC6-09 concurrent sends do not interfere", async () => {
    sdk.send.mockImplementation((p) =>
      (p as { subject: string }).subject === "bad"
        ? Promise.resolve(providerError(500))
        : Promise.resolve(SENT),
    );
    const s = await sender("resend", "ci", recorder());
    const results = await Promise.all(
      ["a", "bad", "b", "bad", "c"].map((subject) => s.send({ ...MESSAGE, subject })),
    );
    expect(results.map((r) => r.ok)).toEqual([true, false, true, false, true]);
  });

  it("AC3-07 no automatic retry: one failing send is one SDK call, also after 30 s of fake time", async () => {
    vi.useFakeTimers();
    sdk.send.mockResolvedValue(providerError(500));
    await (await sender("resend", "ci", recorder())).send(MESSAGE);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(sdk.send).toHaveBeenCalledTimes(1);
  });

  it("AC3-07 D6 fail then success is 2 SDK calls and 2 rows (a retry is a new message)", async () => {
    sdk.send.mockResolvedValueOnce(providerError(500)).mockResolvedValueOnce(SENT);
    const store = recorder();
    const s = await sender("resend", "preview", store);
    await s.send(MESSAGE);
    await s.send(MESSAGE);
    expect(sdk.send).toHaveBeenCalledTimes(2);
    expect(store.rows).toHaveLength(2);
  });

  it("AC3-05 D6 provider error and a throw both keep exactly one copy", async () => {
    for (const impl of [
      () => Promise.resolve(providerError(500)),
      () => Promise.reject(new Error("x")),
    ]) {
      sdk.send.mockImplementation(impl);
      const store = recorder();
      const result = await (await sender("resend", "preview", store)).send(MESSAGE);
      expect(result.ok).toBe(false);
      expect(store.rows).toEqual([MESSAGE]);
    }
  });

  it("AC3-06 D6 provider ok but the copy fails: Result ok, logged by code only", async () => {
    const store = recorder(
      () => new Error(`insert failed for ${ADDR} ${SUBJECT} postgresql://u:${KEY}@h/db`),
    );
    const result = await (await sender("resend", "preview", store)).send(MESSAGE);
    expect(result).toEqual({ ok: true, data: null });
    expect(logs.count()).toBeGreaterThan(0);
    expectClean(logs.text());
  });

  it("AC3-09 D6 provider fails AND the copy fails: the provider's error Result, nothing thrown, clean logs", async () => {
    sdk.send.mockResolvedValue(providerError(500));
    const store = recorder(() => new Error(`${ADDR} ${KEY}`));
    const result = await (await sender("resend", "preview", store)).send(MESSAGE);
    expect(result).toEqual({
      ok: false,
      error: { code: "INTERNAL", message: messages.Email.sendFailed },
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(unhandled).toEqual([]);
    expect(logs.count()).toBeGreaterThanOrEqual(2);
    expectClean(logs.text());
  });

  it("AC1-07/AC1-10 outbox store failure (cause carries PII and a URL): error Result, clean log", async () => {
    const store = recorder(
      () => new Error(`connect ECONNREFUSED postgresql://u:${KEY}@h:5/db for ${ADDR}`),
    );
    const result = await (await sender("outbox", "ci", store)).send(MESSAGE);
    expect(result).toEqual({
      ok: false,
      error: { code: "INTERNAL", message: messages.Email.sendFailed },
    });
    expect(logs.count()).toBeGreaterThan(0);
    expectClean(logs.text() + JSON.stringify(result));
  });

  it("AC6-07 the success path writes nothing sensitive in D1..D6", async () => {
    for (const [t, e] of [
      ["outbox", "local"],
      ["outbox", "ci"],
      ["outbox", "preview"],
      ["resend", "local"],
      ["resend", "ci"],
      ["resend", "preview"],
    ] as const) {
      await (await sender(t, e, recorder())).send(MESSAGE);
    }
    expectClean(logs.text());
  });

  it("AC6-08 a failure Result is serialisable and holds only code, message and (429) retryAfter", async () => {
    sdk.send.mockResolvedValue(providerError(429, "rate_limit_exceeded", { "retry-after": "30" }));
    const limited = await (await sender("resend", "ci", recorder())).send(MESSAGE);
    expect(JSON.parse(JSON.stringify(limited))).toEqual({
      ok: false,
      error: { code: "RATE_LIMITED", message: messages.Email.rateLimited, retryAfter: 30 },
    });
    sdk.send.mockResolvedValue(providerError(500));
    const failed = await (await sender("resend", "ci", recorder())).send(MESSAGE);
    expect(Object.keys((failed as { error: object }).error).sort()).toEqual(["code", "message"]);
  });

  it.each([
    ["30", 30],
    ["1", 1],
    ["3600", 3600],
    // Round 2 (B5): a longer wait is passed on as the one-hour maximum, not replaced by the default.
    ["3601", 3600],
    ["7200", 3600],
    ["86400", 3600],
    ["abc", 60],
    ["", 60],
    ["-5", 60],
    ["0", 60],
    ["1.5", 60],
    ["99999999999999999999", 60],
  ])("AC6-13 retry-after %j gives %i", async (header, expected) => {
    sdk.send.mockResolvedValue(
      providerError(429, "rate_limit_exceeded", { "retry-after": header }),
    );
    const result = await (await sender("resend", "ci", recorder())).send(MESSAGE);
    expect(result).toMatchObject({ ok: false, error: { retryAfter: expected } });
  });

  it.each([[undefined], [null], [{}]])(
    "AC6-13 missing headers (%j) gives the default 60",
    async (headers) => {
      sdk.send.mockResolvedValue({
        data: null,
        error: { statusCode: 429, name: "x", message: "m" },
        headers,
      });
      const result = await (await sender("resend", "ci", recorder())).send(MESSAGE);
      expect(result).toMatchObject({ ok: false, error: { code: "RATE_LIMITED", retryAfter: 60 } });
    },
  );

  it("AC6-13 retryAfter is absent from every non-429 result and requestId is absent everywhere", async () => {
    sdk.send.mockResolvedValue(providerError(503, "x", { "retry-after": "30" }));
    const failed = await (await sender("resend", "ci", recorder())).send(MESSAGE);
    expect(JSON.stringify(failed)).not.toContain("retryAfter");
    expect(JSON.stringify(failed)).not.toContain("requestId");
  });

  it("AC6-10 an adapter built without a usable key returns ok:false at call time and never throws", async () => {
    const { createResendAdapter } = await import("../../../src/server/email/resend-adapter");
    sdk.send.mockRejectedValue(new Error("401"));
    const adapter = createResendAdapter({ apiKey: "", from: FROM });
    const result = await adapter.send(MESSAGE);
    expect(result.ok).toBe(false);
  });
});
