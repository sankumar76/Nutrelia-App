import { beforeEach, describe, expect, it, vi } from "vitest";
import { TEST_AUTH_SECRET } from "../../../tests/support/auth-secret";
import { getAuth } from "./auth";

// NUT-117 AC-1 and AC-2: the Better Auth options that make sign-up uniform and the link safe. The
// behaviour they give is tested against a real database in tests/integration.

const mocks = vi.hoisted(() => ({ sendAfterResponse: vi.fn() }));

vi.mock("@/server/db", () => ({ getDb: () => ({}) }));
vi.mock("@/server/config/env", () => ({
  getEnv: () => ({ APP_ENV: "ci", BETTER_AUTH_SECRET: TEST_AUTH_SECRET }),
}));
vi.mock("@/server/services/mail-delivery", () => ({
  sendAfterResponse: mocks.sendAfterResponse,
}));

const DAY_SECONDS = 86_400;

beforeEach(() => {
  mocks.sendAfterResponse.mockClear();
});

describe("the Better Auth options for email verification", () => {
  it("lets an unverified person sign in, and never signs in at sign-up", () => {
    const { emailAndPassword } = getAuth().options;
    expect(emailAndPassword.requireEmailVerification).toBe(false);
    expect(emailAndPassword.autoSignIn).toBe(false);
  });

  it("mails a 24-hour link on sign-up and never signs in from it", () => {
    const { emailVerification } = getAuth().options;
    expect(emailVerification.sendOnSignUp).toBe(true);
    expect(emailVerification.expiresIn).toBe(DAY_SECONDS);
    expect(emailVerification.autoSignInAfterVerification).toBe(false);
  });

  it("stores verification identifiers hashed", () => {
    expect(getAuth().options.verification.storeIdentifier).toBe("hashed");
  });

  it("builds the link from the token, never from the library's URL, and sends it after the response", async () => {
    const { emailVerification } = getAuth().options;
    await emailVerification.sendVerificationEmail({
      user: {
        id: "u1",
        email: "sana@example.test",
        emailVerified: false,
        name: "Sana",
        createdAt: new Date(0),
        updatedAt: new Date(0),
      },
      url: "http://localhost:3100/api/auth/verify-email?token=aaa.bbb.ccc",
      token: "aaa.bbb.ccc",
    });
    expect(mocks.sendAfterResponse).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ to: "sana@example.test" }),
    );
    const [message] = mocks.sendAfterResponse.mock.calls[0] as [{ text: string }];
    expect(message.text).toContain("/verify-email#token=aaa.bbb.ccc");
    expect(message.text).not.toContain("/api/auth/");
  });
});
