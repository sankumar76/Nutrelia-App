import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import messages from "@/messages/en.json";

// NUT-15 AC-8: the test-version banner is shown only when APP_ENV is `preview` (NFR-20).

const { getEnv } = vi.hoisted(() => ({ getEnv: vi.fn<() => { APP_ENV: string }>() }));

vi.mock("@/server/config/env", () => ({ getEnv }));
vi.mock("next-intl/server", async () =>
  (await import("../../../tests/support/intl")).intlServerMock(),
);

const { PreviewBanner } = await import("./preview-banner");

beforeEach(() => {
  getEnv.mockReset();
});

describe("PreviewBanner (AC-8)", () => {
  it.each(["local", "ci", "production", ""])(
    "renders nothing when APP_ENV is %j",
    async (appEnv) => {
      getEnv.mockReturnValue({ APP_ENV: appEnv });
      expect(await PreviewBanner()).toBeNull();
    },
  );

  describe("when APP_ENV is preview", () => {
    getEnv.mockReturnValue({ APP_ENV: "preview" });

    it("states made-up names only, with the copy from en.json", async () => {
      getEnv.mockReturnValue({ APP_ENV: "preview" });
      const html = renderToStaticMarkup(await PreviewBanner());
      expect(html).toContain(messages.Shell.testVersion.title);
      expect(html).toContain(messages.Shell.testVersion.body);
      expect(messages.Shell.testVersion.body).toBe(
        "Use made-up names only. Please do not enter real health details.",
      );
    });

    it("is a labelled region that cannot be dismissed and is not a live region", async () => {
      getEnv.mockReturnValue({ APP_ENV: "preview" });
      const html = renderToStaticMarkup(await PreviewBanner());
      expect(html).toMatch(/^<section aria-label="Test version"/);
      expect(html).not.toMatch(/<(button|a|input)[\s>]|role=|aria-live|tabindex|<h[1-6]/);
    });

    it("shows no environment name, version, host or commit and hides its icon", async () => {
      getEnv.mockReturnValue({ APP_ENV: "preview" });
      const html = renderToStaticMarkup(await PreviewBanner());
      expect(html).not.toMatch(/preview|vercel|localhost|commit|version \d/i);
      expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
    });
  });
});
