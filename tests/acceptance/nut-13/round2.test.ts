import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import messages from "../../../src/messages/en.json";
import type { EmailMessage, OutboxStore } from "../../../src/server/email";
import { ADDR, BODY, FROM, KEY, MESSAGE, SENTINELS, SUBJECT, captureLogs } from "./capture";
import type { LogCapture } from "./capture";

// NUT-13 QA round 2: black-box checks of the developer's fix pass (A3 body limit, B1 trimming,
// B2 mailbox allow-list, B4 abort and idempotency key, B5 rate-limit names and cap, PRF-01 linear
// link trimming). The Resend SDK is a module mock or the real SDK over a stubbed `fetch`; nothing
// ever reaches the network.

const sdk = vi.hoisted(() => ({
  send: vi.fn<(payload: unknown, options?: unknown) => unknown>(),
}));
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: (payload: unknown, options?: unknown) => sdk.send(payload, options) };
  },
}));

function recorder(): OutboxStore & { rows: EmailMessage[]; attempts: number } {
  const rows: EmailMessage[] = [];
  const state = { rows, attempts: 0 };
  return Object.assign(state, {
    add: (message: EmailMessage) => {
      state.attempts += 1;
      rows.push(message);
      return Promise.resolve();
    },
  });
}

async function resendSender(store: OutboxStore = recorder(), appEnv: "ci" | "preview" = "ci") {
  const { createEmailSender } = await import("../../../src/server/email");
  return createEmailSender(
    { APP_ENV: appEnv, EMAIL_TRANSPORT: "resend", RESEND_API_KEY: KEY, EMAIL_FROM: FROM },
    store,
  );
}
async function outboxSender(store: OutboxStore) {
  const { createEmailSender } = await import("../../../src/server/email");
  return createEmailSender({ APP_ENV: "ci", EMAIL_TRANSPORT: "outbox" }, store);
}

let logs: LogCapture;
beforeEach(() => {
  sdk.send.mockReset();
  sdk.send.mockResolvedValue({ data: { id: "m1" }, error: null, headers: {} });
  logs = captureLogs();
});
afterEach(() => {
  logs.restore();
  vi.useRealTimers();
});

describe("A3 body limit: 20,000 characters (R2-01)", () => {
  it.each([
    [1, true],
    [19_999, true],
    [20_000, true],
    [20_001, false],
    [100_000, false],
  ])("a body of %i characters is accepted: %s", async (length, accepted) => {
    const store = recorder();
    const result = await (await outboxSender(store)).send({ ...MESSAGE, text: "y".repeat(length) });
    expect(result.ok).toBe(accepted);
    expect(store.rows).toHaveLength(accepted ? 1 : 0);
    if (!accepted) expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
  });

  it("the limit counts characters (code points), not UTF-16 units: 20,000 emoji are accepted, 20,001 refused (observation)", async () => {
    const store = recorder();
    const s = await outboxSender(store);
    expect((await s.send({ ...MESSAGE, text: "\u{1F600}".repeat(20_000) })).ok).toBe(true);
    expect((await s.send({ ...MESSAGE, text: "\u{1F600}".repeat(20_001) })).ok).toBe(false);
  });

  it("a refused body reaches neither transport nor log, and the message names no value", async () => {
    const store = recorder();
    const result = await (
      await resendSender(store, "preview")
    ).send({ ...MESSAGE, text: `${BODY}${"y".repeat(20_001)}` });
    expect(result.ok).toBe(false);
    expect(sdk.send).not.toHaveBeenCalled();
    expect(store.attempts).toBe(0);
    const everything = JSON.stringify(result) + logs.text();
    for (const sentinel of SENTINELS) expect(everything).not.toContain(sentinel);
  });
});

describe("B4 idempotency key (R2-02)", () => {
  it("is passed to the provider as an option when given, and absent when not", async () => {
    const s = await resendSender();
    await s.send(MESSAGE);
    await s.send({ ...MESSAGE, idempotencyKey: "verify-42" });
    const [first, second] = sdk.send.mock.calls;
    expect(first?.[1]).not.toHaveProperty("idempotencyKey");
    expect(second?.[1]).toMatchObject({ idempotencyKey: "verify-42" });
    // The payload itself never carries the key.
    expect(second?.[0]).not.toHaveProperty("idempotencyKey");
  });

  it.each([
    ["empty", ""],
    ["a space", "a b"],
    ["a tab", "a\tb"],
    ["CR LF", "a\r\nX-Injected: 1"],
    ["non-ASCII", "schl\u00fcssel"],
    ["257 characters", "k".repeat(257)],
  ])("a key with %s is refused before any transport", async (_label, key) => {
    const store = recorder();
    const result = await (
      await resendSender(store, "preview")
    ).send({ ...MESSAGE, idempotencyKey: key });
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
    expect(sdk.send).not.toHaveBeenCalled();
    expect(store.attempts).toBe(0);
  });

  it.each(["k", "k".repeat(256), "verify-42_A.b~c:9", "!~"])("key %j is accepted", async (key) => {
    const result = await (await resendSender()).send({ ...MESSAGE, idempotencyKey: key });
    expect(result.ok).toBe(true);
  });

  it("the outbox transport accepts a key and never writes it anywhere", async () => {
    const store = recorder();
    const result = await (
      await outboxSender(store)
    ).send({ ...MESSAGE, idempotencyKey: "SENTINEL_IDEMPOTENCY_KEY" });
    expect(result.ok).toBe(true);
    // The row type is the message; the repository maps only to/subject/text (see the database test AC1-03).
    expect(sdk.send).not.toHaveBeenCalled();
  });

  it("the key is not logged on a failure", async () => {
    sdk.send.mockResolvedValue({
      data: null,
      error: { statusCode: 500, name: "application_error", message: "m" },
      headers: {},
    });
    const result = await (
      await resendSender()
    ).send({
      ...MESSAGE,
      idempotencyKey: "SENTINEL_IDEMPOTENCY_KEY",
    });
    expect(result.ok).toBe(false);
    expect(logs.text() + JSON.stringify(result)).not.toContain("SENTINEL_IDEMPOTENCY_KEY");
  });
});

describe("B4 abort at the deadline (R2-03)", () => {
  it("the provider call receives a signal that is aborted at 10 s, and the Result is INTERNAL", async () => {
    vi.useFakeTimers();
    let seen: AbortSignal | undefined;
    sdk.send.mockImplementation((_payload, options) => {
      seen = (options as { signal: AbortSignal }).signal;
      return new Promise(() => undefined);
    });
    const pending = (await resendSender()).send(MESSAGE);
    await vi.advanceTimersByTimeAsync(9_999);
    expect(seen?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(seen?.aborted).toBe(true);
    const result = await pending;
    expect(result).toMatchObject({ ok: false, error: { code: "INTERNAL" } });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("a send that finishes in time is never aborted and leaves no timer", async () => {
    vi.useFakeTimers();
    let seen: AbortSignal | undefined;
    sdk.send.mockImplementation((_payload, options) => {
      seen = (options as { signal: AbortSignal }).signal;
      return Promise.resolve({ data: { id: "m" }, error: null, headers: {} });
    });
    const result = await (await resendSender()).send(MESSAGE);
    expect(result.ok).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(seen?.aborted).toBe(false);
  });
});

describe("B5 rate-limit recognition (R2-04)", () => {
  it.each(["rate_limit_exceeded", "daily_quota_exceeded", "monthly_quota_exceeded"])(
    "error name %s without a status code gives RATE_LIMITED with the header wait",
    async (name) => {
      sdk.send.mockResolvedValue({
        data: null,
        error: { name, message: "m" },
        headers: { "retry-after": "45" },
      });
      expect(await (await resendSender()).send(MESSAGE)).toMatchObject({
        ok: false,
        error: { code: "RATE_LIMITED", retryAfter: 45 },
      });
    },
  );

  it.each([
    ["a validation error name", 422, "validation_error"],
    ["a server error", 500, "application_error"],
    ["a similar name", 400, "rate_limit_exceeded_not"],
    ["name in capitals", 400, "RATE_LIMIT_EXCEEDED"],
  ])("%s stays INTERNAL", async (_label, statusCode, name) => {
    sdk.send.mockResolvedValue({
      data: null,
      error: { statusCode, name, message: "m" },
      headers: { "retry-after": "45" },
    });
    const result = await (await resendSender()).send(MESSAGE);
    expect(result).toMatchObject({
      ok: false,
      error: { code: "INTERNAL", message: messages.Email.sendFailed },
    });
    expect(JSON.stringify(result)).not.toContain("retryAfter");
  });

  it("the RATE_LIMITED message is the fixed one and holds no provider text", async () => {
    sdk.send.mockResolvedValue({
      data: null,
      error: { statusCode: 429, name: "rate_limit_exceeded", message: `to ${ADDR} ${SUBJECT}` },
      headers: {},
    });
    const result = await (await resendSender()).send(MESSAGE);
    expect(result).toMatchObject({
      ok: false,
      error: { code: "RATE_LIMITED", message: messages.Email.rateLimited, retryAfter: 60 },
    });
    expect(JSON.stringify(result) + logs.text()).not.toContain(ADDR);
  });
});

describe("B2 mailbox gate allow-list (R2-05)", () => {
  it.each([
    ["outbox", "local", true],
    ["outbox", "ci", true],
    ["outbox", "preview", true],
    ["resend", "local", false],
    ["resend", "ci", false],
    ["resend", "preview", true],
    ["outbox", "production", false],
    ["resend", "production", false],
    ["outbox", "Preview", false],
    ["outbox", "", false],
    ["outbox", undefined, false],
  ])("transport %s on APP_ENV %j: open is %s", async (transport, appEnv, open) => {
    const { isMailboxOpen } = await import("../../../src/server/email/email-policy");
    expect(isMailboxOpen({ EMAIL_TRANSPORT: transport, APP_ENV: appEnv } as never)).toBe(open);
  });
});

describe("PRF-01 linear link trimming and URL length cap (R2-06)", () => {
  it("a 50,000-character run of closing parentheses finishes quickly and stays plain text (over the cap)", async () => {
    const { splitLinks } = await import("../../../src/lib/linkify");
    const text = `https://example.test/a${")".repeat(50_000)}`;
    const t0 = performance.now();
    const segments = splitLinks(text);
    expect(performance.now() - t0).toBeLessThan(500);
    expect(segments.every((s) => s.kind === "text")).toBe(true);
    expect(segments.map((s) => s.value).join("")).toBe(text);
  });

  it("a run of 2,000 closing parentheses is under the cap: linked and trimmed to the address", async () => {
    const { splitLinks } = await import("../../../src/lib/linkify");
    const t0 = performance.now();
    const segments = splitLinks(`https://example.test/a${")".repeat(2_000)}`);
    expect(performance.now() - t0).toBeLessThan(500);
    expect(segments[0]).toEqual({ kind: "link", value: "https://example.test/a" });
  });

  it("the same for a long run of punctuation and of opening parentheses", async () => {
    const { splitLinks } = await import("../../../src/lib/linkify");
    for (const run of [".".repeat(50_000), "(".repeat(50_000), "(a)".repeat(10_000)]) {
      const t0 = performance.now();
      splitLinks(`see https://example.test/x${run} end`);
      expect(performance.now() - t0).toBeLessThan(500);
    }
  });

  it("a candidate of 2,048 characters is linked and one of 2,049 stays plain text", async () => {
    const { splitLinks } = await import("../../../src/lib/linkify");
    const prefix = "https://example.test/";
    const links = (length: number) =>
      splitLinks(prefix + "a".repeat(length - prefix.length)).filter((s) => s.kind === "link");
    expect(links(2_048)).toHaveLength(1);
    expect(links(2_049)).toHaveLength(0);
  });

  it("trailing punctuation and an unmatched parenthesis are still dropped, a matched pair is kept", async () => {
    const { splitLinks } = await import("../../../src/lib/linkify");
    const hrefs = (text: string) =>
      splitLinks(text).flatMap((s) => (s.kind === "link" ? [s.value] : []));
    expect(hrefs("(see https://example.test/x).")).toEqual(["https://example.test/x"]);
    expect(hrefs("https://example.test/a_(b).")).toEqual(["https://example.test/a_(b)"]);
    expect(hrefs("https://example.test/a_(b)),;")).toEqual(["https://example.test/a_(b)"]);
    expect(hrefs("https://example.test/x?!.:,")).toEqual(["https://example.test/x"]);
  });
});
