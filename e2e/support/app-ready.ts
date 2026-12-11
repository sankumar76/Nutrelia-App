import type { Page } from "@playwright/test";

// Shared by the specs that used to wait for `networkidle` (C35, GitHub issue #42). On Firefox,
// `networkidle` sometimes did not settle within the timeout on a page that had finished loading, so
// these helpers wait for a positive "the app is ready" signal and, for "nothing bad happened"
// checks, for a quiet period measured in request starts (a request that stays open cannot block it).

declare global {
  interface Window {
    // Set by the Next.js client at module evaluation, before React hydrates.
    next?: { version?: string };
  }
}

const READY_TIMEOUT_MS = 10_000;
/** The quiet period `networkidle` used: no new request for 500 ms. */
const QUIET_MS = 500;
/** Upper bound for the quiet period; reaching it is not a failure. */
const QUIET_CAP_MS = 5_000;
const QUIET_POLL_MS = 50;

/**
 * Waits for the `load` event, then until the Next.js client has booted (`window.next.version`) and
 * React has COMMITTED the hydration of the document: the root fiber that `hydrateRoot(document)`
 * keeps under `document.__reactContainer$...` is no longer dehydrated. That is later than the
 * first `__reactFiber$` key on a node, which React writes while it is still rendering.
 *
 * It does not mean the page has settled: effects, `next/script` scripts and requests they start may
 * still follow. A check that something did NOT happen must also call `waitForRequestQuiet`, or use
 * `settleAfterLoad`. Works on any route, including the 404 page. Throws after `READY_TIMEOUT_MS`.
 */
export async function waitForAppReady(page: Page): Promise<void> {
  await page.waitForLoadState("load");
  await page.waitForFunction(
    () => {
      // Runs in the page: no imports or outer helpers are available here.
      const readState = (value: unknown, name: string): unknown =>
        typeof value === "object" && value !== null && name in value
          ? Reflect.get(value, name)
          : undefined;
      const key = Object.keys(document).find((name) => name.startsWith("__reactContainer$"));
      const hostRoot: unknown = key === undefined ? undefined : Reflect.get(document, key);
      const current = readState(readState(hostRoot, "stateNode"), "current");
      const dehydrated = readState(readState(current, "memoizedState"), "isDehydrated");
      return window.next?.version !== undefined && dehydrated === false;
    },
    undefined,
    { timeout: READY_TIMEOUT_MS },
  );
}

/**
 * Keeps the page under observation until no new request has STARTED for `QUIET_MS`, capped at
 * `QUIET_CAP_MS`. Reaching the cap is not a failure: the caller's assertion then covers a longer
 * window. Call it after `waitForAppReady`, before asserting that nothing happened.
 */
export async function waitForRequestQuiet(page: Page): Promise<void> {
  let lastStart = Date.now();
  const onRequest = (): void => {
    lastStart = Date.now();
  };
  page.on("request", onRequest);
  try {
    const deadline = Date.now() + QUIET_CAP_MS;
    while (Date.now() - lastStart < QUIET_MS && Date.now() < deadline) {
      await new Promise((done) => setTimeout(done, QUIET_POLL_MS));
    }
  } finally {
    page.off("request", onRequest);
  }
}

/**
 * `waitForAppReady` then `waitForRequestQuiet`, for tests that assert that nothing happened (no
 * violation, no foreign request). Resolves to whether the app became ready instead of throwing, so
 * the caller can check its violation lists first and report the blocked directive, and only then
 * assert `ready`; a CSP block on the Next.js scripts would otherwise end as a bare timeout.
 */
export async function settleAfterLoad(page: Page): Promise<boolean> {
  const ready = await waitForAppReady(page).then(
    () => true,
    () => false,
  );
  await waitForRequestQuiet(page);
  return ready;
}
