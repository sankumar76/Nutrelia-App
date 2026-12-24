import { beforeEach, describe, expect, it, vi } from "vitest";
import { isTestMailboxActive, sendAfterResponse } from "./mail-delivery";

// NUT-117 AC-2 and AC-8: mail leaves the request path, and the mailbox note follows the transport.

const mocks = vi.hoisted(() => ({
  after: vi.fn(),
  send: vi.fn(),
  transport: "outbox",
}));

vi.mock("next/server", () => ({ after: mocks.after }));
vi.mock("./email", () => ({ getEmailSender: () => ({ send: mocks.send }) }));
vi.mock("@/server/config/env", () => ({
  getEnv: () => ({ EMAIL_TRANSPORT: mocks.transport }),
}));

const MESSAGE = { to: "sana@example.test", subject: "s", text: "t" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.transport = "outbox";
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
  it("is true only for the outbox transport", () => {
    expect(isTestMailboxActive()).toBe(true);
    mocks.transport = "resend";
    expect(isTestMailboxActive()).toBe(false);
  });
});
