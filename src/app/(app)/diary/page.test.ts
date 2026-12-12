import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// NUT-15 AC-4: `/diary` opens today's Diary, judged in the default time zone (IST), not in UTC.

const { redirect } = vi.hoisted(() => ({
  redirect: vi.fn((): never => {
    throw new Error("NEXT_REDIRECT");
  }),
}));

vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));
const { requireUser } = vi.hoisted(() => ({ requireUser: vi.fn(() => Promise.resolve({})) }));
vi.mock("@/server/auth/guards", () => ({ requireUser }));

const { default: DiaryIndexPage } = await import("./page");

beforeEach(() => {
  vi.useFakeTimers();
  redirect.mockClear();
  requireUser.mockClear();
  requireUser.mockResolvedValue({});
});

afterEach(() => {
  vi.useRealTimers();
});

describe("/diary guard (NUT-17 AC-8)", () => {
  it("asks for a session before it redirects anywhere", async () => {
    requireUser.mockRejectedValue(new Error("NEXT_REDIRECT_LOGIN"));
    await expect(DiaryIndexPage()).rejects.toThrow("NEXT_REDIRECT_LOGIN");
    expect(requireUser).toHaveBeenCalledOnce();
    expect(redirect).not.toHaveBeenCalled();
  });
});

describe("/diary (AC-4)", () => {
  it("redirects to today's Diary in Asia/Kolkata", async () => {
    vi.setSystemTime(new Date("2026-11-17T18:30:00Z"));
    await expect(DiaryIndexPage()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/diary/2026-11-18");
  });

  it("still names the previous day one second before 18:30 UTC (a UTC slice would be wrong)", async () => {
    vi.setSystemTime(new Date("2026-11-17T18:29:59Z"));
    await expect(DiaryIndexPage()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/diary/2026-11-17");
  });
});
