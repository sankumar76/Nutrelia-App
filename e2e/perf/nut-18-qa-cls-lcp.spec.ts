import { expect, test, type Page } from "@playwright/test";
import { AUTH_STATE_PATH } from "../support/auth";

// NUT-18 QA, G-04 / C32: CLS, LCP and server response of /login (a guest) and /more (signed in) on the
// production build, Chromium only, behind E2E_PERF=true so a timing assertion never turns the default
// run red (D-022, D-023). Same method as e2e/perf/nut-15-qa-cls-lcp.spec.ts: mobile 360 x 740 with
// 4x CPU slowdown and 1.6 Mbit/s with 150 ms round trip; desktop 1440 x 900 without throttling;
// median of five loads.

test.skip(process.env["E2E_PERF"] !== "true", "timing checks run only with E2E_PERF=true");
test.skip(({ browserName }) => browserName !== "chromium", "CDP throttling is Chromium only");

const RUNS = 5;
const CLS_LIMIT = 0.1;
const LCP_LIMIT_MS = 2000;
const TTFB_LIMIT_MS = 600;

interface Sample {
  readonly cls: number;
  readonly lcp: number;
  readonly ttfb: number;
}

async function measure(page: Page, path: string): Promise<Sample> {
  await page.goto(path, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  return page.evaluate(
    () =>
      new Promise<{ cls: number; lcp: number; ttfb: number }>((resolve) => {
        let cls = 0;
        let lcp = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if ("value" in entry && typeof entry.value === "number") {
              if (!("hadRecentInput" in entry) || entry.hadRecentInput !== true) cls += entry.value;
            }
          }
        }).observe({ type: "layout-shift", buffered: true });
        new PerformanceObserver((list) => {
          const last = list.getEntries().at(-1);
          if (last !== undefined) lcp = last.startTime;
        }).observe({ type: "largest-contentful-paint", buffered: true });
        setTimeout(() => {
          const nav = performance.getEntriesByType("navigation")[0];
          resolve({
            cls,
            lcp,
            ttfb: nav instanceof PerformanceNavigationTiming ? nav.responseStart : -1,
          });
        }, 200);
      }),
  );
}

const median = (values: number[]): number =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

const profiles = [
  { name: "mobile", size: { width: 360, height: 740 }, throttle: true },
  { name: "desktop", size: { width: 1440, height: 900 }, throttle: false },
] as const;

for (const profile of profiles) {
  for (const [path, signedIn] of [
    ["/login", false],
    ["/more", true],
  ] as const) {
    test(`${profile.name} ${path}: CLS <= ${String(CLS_LIMIT)}, LCP <= ${String(LCP_LIMIT_MS)} ms, TTFB <= ${String(TTFB_LIMIT_MS)} ms`, async ({
      browser,
    }) => {
      test.setTimeout(180_000);
      const samples: Sample[] = [];
      for (let run = 0; run < RUNS; run++) {
        const context = await browser.newContext({
          viewport: profile.size,
          ...(signedIn ? { storageState: AUTH_STATE_PATH } : {}),
        });
        const page = await context.newPage();
        if (profile.throttle) {
          const session = await context.newCDPSession(page);
          await session.send("Emulation.setCPUThrottlingRate", { rate: 4 });
          await session.send("Network.enable");
          await session.send("Network.emulateNetworkConditions", {
            offline: false,
            latency: 150,
            downloadThroughput: (1.6 * 1024 * 1024) / 8,
            uploadThroughput: (750 * 1024) / 8,
          });
        }
        samples.push(await measure(page, path));
        await context.close();
      }
      const cls = median(samples.map((s) => s.cls));
      const lcp = median(samples.map((s) => s.lcp));
      const ttfb = median(samples.map((s) => s.ttfb));
      const figures = `${profile.name} ${path}: CLS median ${cls.toFixed(4)} max ${Math.max(...samples.map((s) => s.cls)).toFixed(4)}; LCP median ${lcp.toFixed(0)} ms; TTFB median ${ttfb.toFixed(0)} ms`;
      test.info().annotations.push({ type: "C32", description: figures });
      process.stdout.write(`C32 ${figures}\n`);
      expect(cls).toBeLessThanOrEqual(CLS_LIMIT);
      expect(lcp).toBeLessThanOrEqual(LCP_LIMIT_MS);
      expect(ttfb).toBeLessThanOrEqual(TTFB_LIMIT_MS);
    });
  }
}
