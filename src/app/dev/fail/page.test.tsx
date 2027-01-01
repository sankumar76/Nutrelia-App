import { beforeEach, describe, expect, it, vi } from "vitest";

// NUT-153 AC-7: the failure probe throws a fixed error where developer pages exist, and is closed
// like the other developer pages anywhere else.

const { getEnv, notFound, connection } = vi.hoisted(() => ({
  getEnv: vi.fn<() => { APP_ENV: string }>(),
  notFound: vi.fn((): never => {
    throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
  }),
  connection: vi.fn(() => Promise.resolve()),
}));

vi.mock("@/server/config/env", () => ({ getEnv }));
vi.mock("next/navigation", () => ({ notFound }));
vi.mock("next/server", () => ({ connection }));
vi.mock("next-intl/server", () => ({
  getTranslations: () => Promise.resolve((key: string) => key),
}));

const { default: DevFailPage, generateMetadata } = await import("./page");

beforeEach(() => {
  getEnv.mockReset();
  notFound.mockClear();
  connection.mockClear();
});

describe("/dev/fail (AC-7)", () => {
  it.each(["local", "ci", "preview"])("throws DEV_FAIL_PROBE on %s", async (appEnv) => {
    getEnv.mockReturnValue({ APP_ENV: appEnv });
    await expect(DevFailPage()).rejects.toThrow(/^DEV_FAIL_PROBE$/);
    await expect(generateMetadata()).resolves.toEqual({});
    expect(connection).toHaveBeenCalled();
  });

  it.each(["production", "staging", ""])("is closed when APP_ENV is %j", async (appEnv) => {
    getEnv.mockReturnValue({ APP_ENV: appEnv });
    await expect(DevFailPage()).rejects.toThrow("404");
    expect(notFound).toHaveBeenCalledOnce();
    await expect(generateMetadata()).resolves.toEqual({ title: "documentTitle" });
  });
});
