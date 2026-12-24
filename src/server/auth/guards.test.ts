import type * as ReactModule from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError, httpStatusFor } from "@/lib/errors";
import messages from "@/messages/en.json";

// AC-8 and the guard contract (NUT-17 / NUT-59, NUT-15 review SEC-04): a page or layout redirects a
// guest to /login?next=<path>; an action gets an UNAUTHENTICATED or EMAIL_UNVERIFIED error; a failure
// to read the session is never a pass.

const { getSession, headerValues, redirect } = vi.hoisted(() => ({
  getSession: vi.fn(),
  headerValues: new Map<string, string>(),
  redirect: vi.fn((): never => {
    throw new Error("NEXT_REDIRECT");
  }),
}));

vi.mock("next/headers", () => ({
  headers: () => Promise.resolve(new Headers([...headerValues])),
}));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof ReactModule>()),
  // Without a request there is no per-request cache to share: run the function every time.
  cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));
vi.mock("./auth", () => ({ getAuth: () => ({ api: { getSession } }) }));

const { getSessionUser, requireActionUser, requireUser, requireVerifiedUser } =
  await import("./guards");

const SESSION = {
  user: {
    id: "u1",
    name: "Sana_01",
    displayUsername: "Sana_01",
    username: "sana_01",
    email: "sana@example.test",
    emailVerified: false,
    role: "USER",
  },
  session: { token: "never-exposed" },
};

beforeEach(() => {
  getSession.mockReset();
  redirect.mockClear();
  headerValues.clear();
});

describe("getSessionUser", () => {
  it("is null for a guest", async () => {
    getSession.mockResolvedValue(null);
    await expect(getSessionUser()).resolves.toBeNull();
  });

  it("returns only the public fields of the user, never the session token", async () => {
    getSession.mockResolvedValue(SESSION);
    const user = await getSessionUser();
    expect(user).toEqual({
      id: "u1",
      displayUsername: "Sana_01",
      username: "sana_01",
      email: "sana@example.test",
      emailVerified: false,
      role: "USER",
    });
    expect(JSON.stringify(user)).not.toContain("never-exposed");
  });

  it("gives an unknown role the lower one", async () => {
    getSession.mockResolvedValue({ ...SESSION, user: { ...SESSION.user, role: "SUPERUSER" } });
    expect((await getSessionUser())?.role).toBe("USER");
  });

  it("keeps ADMIN as ADMIN", async () => {
    getSession.mockResolvedValue({ ...SESSION, user: { ...SESSION.user, role: "ADMIN" } });
    expect((await getSessionUser())?.role).toBe("ADMIN");
  });

  it("falls back to the stored name when there is no display username", async () => {
    getSession.mockResolvedValue({
      ...SESSION,
      user: { ...SESSION.user, displayUsername: null, username: null },
    });
    expect(await getSessionUser()).toMatchObject({
      displayUsername: "Sana_01",
      username: "Sana_01",
    });
  });

  it("does not turn a session-read failure into a guest: it throws", async () => {
    getSession.mockRejectedValue(new Error("database down"));
    await expect(getSessionUser()).rejects.toThrow("database down");
  });
});

describe("requireUser (pages and layouts)", () => {
  it("returns the user when there is a session and does not redirect", async () => {
    getSession.mockResolvedValue(SESSION);
    await expect(requireUser()).resolves.toMatchObject({ id: "u1" });
    expect(redirect).not.toHaveBeenCalled();
  });

  it("redirects a guest to /login with the requested path, slashes kept (AC-8)", async () => {
    getSession.mockResolvedValue(null);
    headerValues.set("x-pathname", "/diary");
    await expect(requireUser()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/login?next=/diary");
  });

  it("keeps a dated path and encodes its query", async () => {
    getSession.mockResolvedValue(null);
    headerValues.set("x-pathname", "/diary/2026-11-18?x=1");
    await expect(requireUser()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/login?next=/diary/2026-11-18%3Fx%3D1");
  });

  it("redirects to plain /login when the path is missing or not a same-site path", async () => {
    getSession.mockResolvedValue(null);
    await expect(requireUser()).rejects.toThrow("NEXT_REDIRECT");
    headerValues.set("x-pathname", "//evil.example");
    await expect(requireUser()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect.mock.calls).toEqual([["/login"], ["/login"]]);
  });

  it("never renders for a failed session read", async () => {
    getSession.mockRejectedValue(new Error("database down"));
    await expect(requireUser()).rejects.toThrow("database down");
    expect(redirect).not.toHaveBeenCalled();
  });
});

describe("requireActionUser and requireVerifiedUser (actions and routes)", () => {
  async function codeOf(promise: Promise<unknown>): Promise<string> {
    try {
      await promise;
    } catch (error) {
      if (error instanceof AppError) return error.code;
      throw error;
    }
    return "no error";
  }

  it("throws UNAUTHENTICATED for a guest, without redirecting", async () => {
    getSession.mockResolvedValue(null);
    await expect(codeOf(requireActionUser())).resolves.toBe("UNAUTHENTICATED");
    await expect(codeOf(requireVerifiedUser())).resolves.toBe("UNAUTHENTICATED");
    expect(redirect).not.toHaveBeenCalled();
  });

  it("throws EMAIL_UNVERIFIED for a session whose email is not verified", async () => {
    getSession.mockResolvedValue(SESSION);
    await expect(requireActionUser()).resolves.toMatchObject({ id: "u1" });
    await expect(codeOf(requireVerifiedUser())).resolves.toBe("EMAIL_UNVERIFIED");
  });

  it("words the refusal from en.json, and it maps to HTTP 403 (NUT-117 AC-7)", async () => {
    getSession.mockResolvedValue(SESSION);
    await expect(requireVerifiedUser()).rejects.toMatchObject({
      message: messages.Auth.verification.errors.emailUnverified,
    });
    expect(httpStatusFor("EMAIL_UNVERIFIED")).toBe(403);
  });

  it("passes a verified user", async () => {
    getSession.mockResolvedValue({ ...SESSION, user: { ...SESSION.user, emailVerified: true } });
    await expect(requireVerifiedUser()).resolves.toMatchObject({ emailVerified: true });
  });
});
