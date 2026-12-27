import { beforeEach, describe, expect, it, vi } from "vitest";
import { isTestMailboxActive, sendAfterResponse } from "./mail-delivery";

// NUT-117 AC-2 and AC-8: mail leaves the request path, and the mailbox note follows the transport.

const mocks = vi.hoisted(() => ({
  after: vi.fn(),
  send: vi.fn(),
  transport: "outbox",
  appEnv: "ci",
}));

vi.mock("next/server", () => ({ after: mocks.after }));
vi.mock("./email", () => ({ getEmailSender: () => ({ send: mocks.send }) }));
vi.mock("@/server/config/env", () => ({
  getEnv: () => ({ APP_ENV: mocks.appEnv, EMAIL_TRANSPORT: mocks.transport }),
}));

const MESSAGE = { to: "sana@example.test", subject: "s", text: "t" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.transport = "outbox";
  mocks.appEnv = "ci";
});

describe("sendAfterResponse", () => {
  it("sends nothing until the response has gone out", async () => {
    sendAfterResponse(MESSAGE);
    expect(mocks.send).not.toHaveBeenCalled();
    expect(mocks.after).toHaveBeenCalledOnce();

    const task = mocks.after.mock.calls[0]?.[0] as () => Promise<void>;
    await task();
    expect(mocks.send).toHaveBeenCalledExactlyOnceWith(MESSAGE);
  });
});

describe("isTestMailboxActive", () => {
  it.each(["local", "ci", "preview"])(
    "is true for the outbox transport where the mailbox is open: %s",
    (appEnv) => {
      mocks.appEnv = appEnv;
      expect(isTestMailboxActive()).toBe(true);
    },
  );

  it.each(["production", "staging", ""])(
    "is false where the mailbox is closed, whatever the transport: %j (fail closed)",
    (appEnv) => {
      mocks.appEnv = appEnv;
      expect(isTestMailboxActive()).toBe(false);
    },
  );

  it("is false for a real transport, on the preview too, though its mailbox is open", () => {
    mocks.appEnv = "preview";
    mocks.transport = "resend";
    expect(isTestMailboxActive()).toBe(false);
  });
});
