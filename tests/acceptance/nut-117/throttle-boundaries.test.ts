import { beforeEach, describe, expect, it, vi } from "vitest";
import { throttleVerifyResend } from "../../../src/server/services/throttle";
import { resetStore, store } from "../../support/auth-attempt-store";

// QA boundary cases for the VERIFY_RESEND window (docs/07-qa/NUT-117-test-cases.md AC6-04, AC6-05),
// with an injected clock over the in-memory stand-in of the repository.

vi.mock("@/server/config/env", async () => ({
  getEnv: (await import("../../support/auth-attempt-store")).envStub,
}));
vi.mock("@/server/log/log-event", () => ({
  logError: vi.fn(),
  logInfo: vi.fn(),
  logWarn: vi.fn(),
}));
vi.mock(
  "@/server/repositories/auth-attempt-repository",
  async () => (await import("../../support/auth-attempt-store")).repositoryStub,
);

const NOW = new Date("2026-12-27T12:00:00.000Z").getTime();

beforeEach(() => {
  resetStore(NOW);
});

function resend(at: number) {
  store.clock = at;
  return throttleVerifyResend({
    clientIp: "203.0.113.90",
    email: "edge117@example.test",
    now: new Date(at),
  });
}

describe("VERIFY_RESEND window edges (NUT-117 AC-6)", () => {
  it("AC6-04 refuses at +59,999 ms", async () => {
    await resend(NOW);
    await expect(resend(NOW + 59_999)).resolves.toMatchObject({ allowed: false, keyType: "EMAIL" });
  });

  it.each([60_000, 60_001, 61_000])("AC6-04 allows at +%i ms", async (age) => {
    await resend(NOW);
    await expect(resend(NOW + age)).resolves.toEqual({ allowed: true });
  });

  it("AC6-05 a refused press is counted, so +61 s after the first is still refused (D-087 (3))", async () => {
    await resend(NOW);
    await expect(resend(NOW + 30_000)).resolves.toMatchObject({ allowed: false });
    await expect(resend(NOW + 61_000)).resolves.toMatchObject({ allowed: false });
    await expect(resend(NOW + 122_000)).resolves.toEqual({ allowed: true });
  });
});
