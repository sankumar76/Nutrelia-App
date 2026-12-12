import { describe, expect, it } from "vitest";
import { hasMalformedPercentEncoding } from "./request-path";

// NUT-15 DEF-009, SEC-09 / QLT-13 (AC5-06, SEC-05): one rule for every route.

describe("hasMalformedPercentEncoding", () => {
  it.each([
    "/%",
    "/diary/%",
    "/diary/%zz",
    "/diary/%E0%A4%A",
    "/diary/%41%",
    "/diary/2026-11-18%",
    "/diary/%c0%af%",
    "/diary/%25%",
    "/diary/2026-11-18/%",
    "/qa-missing/%E0%A4%A",
    "/api/health%",
    "/%/diary",
  ])("flags %s", (pathname) => {
    expect(hasMalformedPercentEncoding(pathname)).toBe(true);
  });

  it.each([
    "/",
    "/diary",
    "/diary/",
    "/diary/2026-11-18",
    "/diary/not-a-date",
    "/diary/%32026-11-18",
    "/diary/%25",
    "/diary/%E0%A4%A4",
    "/diary/%2F",
    "/diary/2026-11-18/extra",
    "/qa-missing",
    "/caf%C3%A9",
  ])("leaves %s to the router", (pathname) => {
    expect(hasMalformedPercentEncoding(pathname)).toBe(false);
  });
});
