import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// NUT-15 AC-4 and QLT-07: the one "open today's Diary" rule, judged in the default time zone (IST).

const { redirect, connection } = vi.hoisted(() => ({
  redirect: vi.fn((): never => {
    throw new Error("NEXT_REDIRECT");
  }),
  connection: vi.fn(() => Promise.resolve()),
}));

vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/server", () => ({ connection }));

const { redirectToTodayDiary } = await import("./redirect-to-today");

beforeEach(() => {
  vi.useFakeTimers();
  redirect.mockClear();
  connection.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("redirectToTodayDiary", () => {
  it("redirects to today's Diary in Asia/Kolkata", async () => {
    vi.setSystemTime(new Date("2026-11-17T18:30:00Z"));
    await expect(redirectToTodayDiary()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/diary/2026-11-18");
  });

  it("still names the previous day one second before 18:30 UTC (a UTC slice would be wrong)", async () => {
    vi.setSystemTime(new Date("2026-11-17T18:29:59Z"));
    await expect(redirectToTodayDiary()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/diary/2026-11-17");
  });

  it("opts into per-request rendering before it reads the date, so 'today' is never prerendered", async () => {
    vi.setSystemTime(new Date("2026-11-17T18:31:00Z"));
    await expect(redirectToTodayDiary()).rejects.toThrow("NEXT_REDIRECT");
    expect(connection).toHaveBeenCalledOnce();
    expect(connection.mock.invocationCallOrder[0]).toBeLessThan(
      redirect.mock.invocationCallOrder[0] ?? 0,
    );
  });
});
