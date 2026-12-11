import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// NUT-15 AC-4: `/` opens today's Diary, the signed-in landing (architecture section 12 row 10).

const { redirect } = vi.hoisted(() => ({
  redirect: vi.fn((): never => {
    throw new Error("NEXT_REDIRECT");
  }),
}));

vi.mock("next/navigation", () => ({ redirect }));

const { default: HomePage } = await import("./page");

beforeEach(() => {
  vi.useFakeTimers();
  redirect.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("/ (AC-4)", () => {
  it("redirects to today's Diary in Asia/Kolkata", () => {
    vi.setSystemTime(new Date("2026-11-17T18:31:00Z"));
    expect(() => HomePage()).toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/diary/2026-11-18");
  });

  it("stays on the previous day before 18:30 UTC", () => {
    vi.setSystemTime(new Date("2026-11-17T18:29:00Z"));
    expect(() => HomePage()).toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/diary/2026-11-17");
  });
});
