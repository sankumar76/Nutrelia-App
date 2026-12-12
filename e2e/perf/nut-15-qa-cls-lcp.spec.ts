import { expect, test, type Page } from "@playwright/test";

// NUT-15 QA, G-08 / C32: CLS, LCP, server response and LCP render delay on the production build,
// Chromium only, behind E2E_PERF=true so a timing assertion can never turn the default run red
// (D-022, D-023). Mobile profile: 360 x 740, 4x CPU slowdown, 1.6 Mbit/s with 150 ms round trip
// (Lighthouse's simulated 4G); desktop: 1440 x 900, no throttling. Median of five loads.

test.skip(process.env["E2E_PERF"] !== "true", "timing checks run only with E2E_PERF=true");
test.skip(({ browserName }) => browserName !== "chromium", "CDP throttling is Chromium only");

const RUNS = 5;
const CLS_LIMIT = 0.1;
const LCP_LIMIT_MS = 2000;
const TTFB_LIMIT_MS = 600;
const RENDER_DELAY_TARGET_MS = 300;

interface Sample {
  readonly cls: number;
  readonly lcp: number;
  readonly ttfb: number;
  readonly lcpElement: string;
}

async function measure(page: Page, path: string): Promise<Sample> {
  await page.goto(path, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  // Buffered observers replay the entries recorded since navigation start, so nothing has to be
  // installed before the load.
  return page.evaluate(
    () =>
      new Promise<{ cls: number; lcp: number; ttfb: number; lcpElement: string }>((resolve) => {
        let cls = 0;
        let lcp = 0;
        let lcpElement = "";
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if ("value" in entry && typeof entry.value === "number") {
              if (!("hadRecentInput" in entry) || entry.hadRecentInput !== true) cls += entry.value;
            }
          }
        }).observe({ type: "layout-shift", buffered: true });
        new PerformanceObserver((list) => {
          const last = list.getEntries().at(-1);
          if (last === undefined) return;
          lcp = last.startTime;
          lcpElement =
            "element" in last && last.element instanceof Element ? last.element.tagName : "";
        }).observe({ type: "largest-contentful-paint", buffered: true });
        setTimeout(() => {
          const nav = performance.getEntriesByType("navigation")[0];
          const ttfb = nav instanceof PerformanceNavigationTiming ? nav.responseStart : -1;
          resolve({ cls, lcp, ttfb, lcpElement });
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
  for (const [label, path] of [
    ["/ (redirect to today's Diary)", "/"],
    ["the Diary", "/diary/2026-11-18"],
    ["an unknown URL", "/qa-missing-nut15"],
  ] as const) {
    test(`${profile.name} ${label}: CLS <= ${String(CLS_LIMIT)}, LCP <= ${String(LCP_LIMIT_MS)} ms, TTFB <= ${String(TTFB_LIMIT_MS)} ms`, async ({
      browser,
    }) => {
      test.setTimeout(180_000);
      const samples: Sample[] = [];
      for (let run = 0; run < RUNS; run++) {
        const context = await browser.newContext({ viewport: profile.size });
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
      const renderDelay = lcp - ttfb;
      const maxCls = Math.max(...samples.map((s) => s.cls));
      const figures = `${profile.name} ${path}: CLS median ${cls.toFixed(4)} max ${maxCls.toFixed(4)}; LCP median ${lcp.toFixed(0)} ms; TTFB median ${ttfb.toFixed(0)} ms; render delay ${renderDelay.toFixed(0)} ms (target ${String(RENDER_DELAY_TARGET_MS)}, diagnostic); element ${samples[0]?.lcpElement ?? ""}`;
      test.info().annotations.push({ type: "C32", description: figures });
      await test.info().attach("C32", { body: figures, contentType: "text/plain" });
      expect(cls).toBeLessThanOrEqual(CLS_LIMIT);
      expect(lcp).toBeLessThanOrEqual(LCP_LIMIT_MS);
      expect(ttfb).toBeLessThanOrEqual(TTFB_LIMIT_MS);
    });
  }
}
