import type { PageResult } from "./judge.ts";
import type { ProbeRecord } from "./probes.ts";

// The entry point `/` for a signed-in user is not a Lighthouse URL: a Cookie sent through
// `extraHeaders` does not carry across the redirect (the second hop answered 307 to /login). It is
// guarded by the `entry` probe (307 to a dated Diary, hop time judged like every probe) and its LCP
// is ESTIMATED for information only (architecture v1.0.11, deviation 2).

/**
 * Diary median LCP + the emulated request latency of the Diary reports + the median of the `/` hop
 * probe: the hop costs one throttled request plus its own server time. Undefined when any part is
 * missing. It cannot fail or warn on its own and is never evidence about `/` (PRF-03).
 */
export function estimateEntryLcp(
  diary: PageResult | undefined,
  entry: ProbeRecord | undefined,
): number | undefined {
  const lcp = diary?.lcp?.median;
  const latency = diary?.requestLatencyMs;
  const hop = entry?.medianMs;
  return lcp === undefined || latency === undefined || hop === undefined
    ? undefined
    : lcp + latency + hop;
}
