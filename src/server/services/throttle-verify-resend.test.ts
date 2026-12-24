import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetStore, store } from "../../../tests/support/auth-attempt-store";
import { ThrottleUnavailableError, throttleVerifyResend } from "./throttle";

// The VERIFY_RESEND throttle (NUT-117 AC-6) against the in-memory stand-in of the repository: IP
// first, then the address, one link per address in 60 seconds. The real table is covered by
// tests/integration/email-verification.test.ts.

vi.mock("@/server/config/env", async () => ({
  getEnv: (await import("../../../tests/support/auth-attempt-store")).envStub,
}));
vi.mock("@/server/log/log-event", () => ({
  logError: vi.fn(),
  logInfo: vi.fn(),
  logWarn: vi.fn(),
}));
vi.mock(
  "@/server/repositories/auth-attempt-repository",
  async () => (await import("../../../tests/support/auth-attempt-store")).repositoryStub,
);

const NOW = new Date("2026-12-24T12:00:00.000Z").getTime();
const IP = "203.0.113.10";

beforeEach(() => {
  resetStore(NOW);
});

function resend(email: string, at = NOW, clientIp: string | undefined = IP) {
  store.clock = at;
  return throttleVerifyResend({ clientIp, email, now: new Date(at) });
}

describe("throttleVerifyResend (NUT-117 AC-6)", () => {
  it("records and counts the IP key before the EMAIL key, under VERIFY_RESEND", async () => {
    await expect(resend("a@example.test")).resolves.toEqual({ allowed: true });
    expect(store.events).toEqual(["insert:IP", "count:IP", "insert:EMAIL", "count:EMAIL"]);
    expect(store.rows.every((row) => row.action === "VERIFY_RESEND")).toBe(true);
  });

  it("refuses the same address inside 60 s, in any letter case, and allows it after", async () => {
    await resend("a@example.test");
    await expect(resend("  A@Example.TEST ", NOW + 59_000)).resolves.toEqual({
      allowed: false,
      keyType: "EMAIL",
    });
    await expect(resend("a@example.test", NOW + 120_000)).resolves.toEqual({ allowed: true });
  });

  it("allows five addresses a minute from one client address and refuses the sixth", async () => {
    for (let n = 1; n <= 5; n += 1) {
      await expect(resend(`p${String(n)}@example.test`)).resolves.toEqual({ allowed: true });
    }
    await expect(resend("p6@example.test")).resolves.toEqual({ allowed: false, keyType: "IP" });
  });

  it("fails closed when the attempt cannot be written", async () => {
    store.failInsert = true;
    await expect(resend("a@example.test")).rejects.toBeInstanceOf(ThrottleUnavailableError);
  });
});
