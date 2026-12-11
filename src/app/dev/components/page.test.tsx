import { beforeEach, describe, expect, it, vi } from "vitest";

// AC-9: the gallery exists for local, ci and preview and answers 404 for any other APP_ENV value.

const { getEnv, notFound } = vi.hoisted(() => ({
  getEnv: vi.fn<() => { APP_ENV: string }>(),
  notFound: vi.fn((): never => {
    throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
  }),
}));

vi.mock("@/server/config/env", () => ({ getEnv }));
vi.mock("next/navigation", () => ({ notFound }));
vi.mock("next-intl/server", () => ({
  getTranslations: () => Promise.resolve((key: string) => key),
}));

const { default: ComponentGalleryPage } = await import("./page");

beforeEach(() => {
  getEnv.mockReset();
  notFound.mockClear();
});

describe("/dev/components gate (NUT-14 AC-9)", () => {
  it.each(["local", "ci", "preview"])("renders the gallery when APP_ENV is %s", async (appEnv) => {
    getEnv.mockReturnValue({ APP_ENV: appEnv });
    await expect(ComponentGalleryPage()).resolves.toBeTruthy();
    expect(notFound).not.toHaveBeenCalled();
  });

  it.each(["production", "staging", ""])("answers 404 when APP_ENV is %j", async (appEnv) => {
    getEnv.mockReturnValue({ APP_ENV: appEnv });
    await expect(ComponentGalleryPage()).rejects.toThrow("404");
    expect(notFound).toHaveBeenCalledOnce();
  });
});
