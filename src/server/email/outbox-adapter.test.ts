import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { runWithRequestId } from "@/server/log/request-context";
import type { EmailMessage, EmailSender, OutboxStore } from "./email-sender";
import { createOutboxAdapter, withOutboxCopy } from "./outbox-adapter";

const message: EmailMessage = {
  to: "sentinel.addr@example.test",
  subject: "SENTINEL_SUBJECT_91c2",
  text: "SENTINEL_BODY_5d7e https://example.test/verify?token=SENTINEL_TOKEN_0b13",
};

function store(failure?: Error): OutboxStore & { readonly added: EmailMessage[] } {
  const added: EmailMessage[] = [];
  return {
    added,
    add: (item) => {
      if (failure !== undefined) return Promise.reject(failure);
      added.push(item);
      return Promise.resolve();
    },
  };
}

function loggedText(spy: MockInstance<typeof console.error | typeof console.warn>): string {
  return JSON.stringify(spy.mock.calls);
}

let consoleError: MockInstance<typeof console.error>;
let consoleWarn: MockInstance<typeof console.warn>;
beforeEach(() => {
  consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
  consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("outbox adapter (AC-1)", () => {
  it("AC-1 writes exactly one row with the message as given and answers ok", async () => {
    const outbox = store();
    await expect(createOutboxAdapter(outbox).send(message)).resolves.toEqual({
      ok: true,
      data: null,
    });
    expect(outbox.added).toEqual([message]);
  });

  it("AC-1 returns an error Result, never throws, and logs nothing from the message when the write fails", async () => {
    const outbox = store(new Error(`connect failed for ${message.to} ${message.subject}`));
    const result = await createOutboxAdapter(outbox).send(message);
    expect(result).toMatchObject({ ok: false, error: { code: "INTERNAL" } });
    expect(consoleError).toHaveBeenCalledOnce();
    expect(loggedText(consoleError)).not.toContain("SENTINEL");
    expect(loggedText(consoleError)).not.toContain("example.test");
    expect(JSON.stringify(result)).not.toContain("SENTINEL");
  });

  it("is not sticky: a failed write does not stop the next send", async () => {
    let calls = 0;
    const flaky: OutboxStore = {
      add: () => (++calls === 1 ? Promise.reject(new Error("down")) : Promise.resolve()),
    };
    const sender = createOutboxAdapter(flaky);
    expect((await sender.send(message)).ok).toBe(false);
    expect((await sender.send(message)).ok).toBe(true);
  });
});

describe("withOutboxCopy (AC-3, NUT-13 decision 1)", () => {
  function transport(result: Awaited<ReturnType<EmailSender["send"]>>): EmailSender & {
    readonly calls: EmailMessage[];
  } {
    const calls: EmailMessage[] = [];
    return {
      calls,
      send: (item) => {
        calls.push(item);
        return Promise.resolve(result);
      },
    };
  }

  it("AC-3 sends once and writes exactly one unchanged copy", async () => {
    const primary = transport({ ok: true, data: null });
    const outbox = store();
    const result = await withOutboxCopy(primary, outbox).send(message);
    expect(result.ok).toBe(true);
    expect(primary.calls).toEqual([message]);
    expect(outbox.added).toEqual([message]);
  });

  it("AC-3 still writes the copy and returns the error when the provider fails", async () => {
    const failure = { ok: false, error: { code: "INTERNAL", message: "x" } } as const;
    const outbox = store();
    const result = await withOutboxCopy(transport(failure), outbox).send(message);
    expect(result).toEqual(failure);
    expect(outbox.added).toEqual([message]);
  });

  it("AC-3 answers ok and logs by code only when the provider succeeded but the copy failed", async () => {
    const outbox = store(new Error(`insert failed ${message.to}`));
    const result = await withOutboxCopy(transport({ ok: true, data: null }), outbox).send(message);
    expect(result).toEqual({ ok: true, data: null });
    expect(consoleWarn).toHaveBeenCalledOnce();
    expect(consoleError).not.toHaveBeenCalled();
    expect(loggedText(consoleWarn)).not.toContain("SENTINEL");
    expect(loggedText(consoleWarn)).not.toContain("example.test");
  });

  it("AC-3 treats two sends of the same content as two messages", async () => {
    const outbox = store();
    const sender = withOutboxCopy(transport({ ok: true, data: null }), outbox);
    await sender.send(message);
    await sender.send(message);
    expect(outbox.added).toHaveLength(2);
  });
});

// NUT-116 AC-1 (b): the adapters log through the structured logger, so each line is one JSON object
// with a fixed event name and, inside a request, the request ID; no address, subject or cause.
describe("outbox adapter log lines (AC-1 (b))", () => {
  const REQUEST_ID = "forwarded-request-0001";

  it("a failed write is one JSON line with the fixed event and the request ID", async () => {
    const outbox = store(new Error(`connect failed for ${message.to} ${message.subject}`));
    await runWithRequestId(REQUEST_ID, () => createOutboxAdapter(outbox).send(message));
    expect(consoleError.mock.calls).toEqual([
      [
        JSON.stringify({
          level: "error",
          event: "email.outbox.write_failed",
          requestId: REQUEST_ID,
        }),
      ],
    ]);
  });

  it("a failed preview copy is one warn line with the fixed event and the request ID", async () => {
    const outbox = store(new Error(`insert failed ${message.to}`));
    const inner: EmailSender = { send: () => Promise.resolve({ ok: true, data: null }) };
    await runWithRequestId(REQUEST_ID, () => withOutboxCopy(inner, outbox).send(message));
    expect(consoleWarn.mock.calls).toEqual([
      [JSON.stringify({ level: "warn", event: "email.outbox.copy_failed", requestId: REQUEST_ID })],
    ]);
  });

  it("outside a request the line has no requestId", async () => {
    await createOutboxAdapter(store(new Error("down"))).send(message);
    expect(consoleError.mock.calls).toEqual([
      [JSON.stringify({ level: "error", event: "email.outbox.write_failed" })],
    ]);
  });
});
