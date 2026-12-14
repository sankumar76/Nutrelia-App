import {
  CLS_MAX,
  LCP_BASELINE_FACTOR,
  LCP_MAX_MS,
  REQUIRED_THROTTLING_METHOD,
  RUNS_PER_URL,
  type PagePlan,
} from "./budgets.ts";
import { definedNumbers, median, spread, type RunMetrics, type Spread } from "./runs.ts";

// Judging the Lighthouse runs of one URL (C51; architecture section 7 "C51 measurement ruling"):
// the guards on every run first, then the medians against the limits. Server response is not judged
// here: Lighthouse's figure includes the emulated latency, so the probes judge it (PRF-04).

export interface PageResult {
  readonly requested: string;
  readonly baselineLcpMs: number;
  readonly finals: readonly string[];
  readonly runs: number;
  readonly lcp: Spread | undefined;
  /** Median CLS. */
  readonly cls: number | undefined;
  /** Median of Lighthouse `server-response-time`: a diagnostic only. */
  readonly serverResponse: number | undefined;
  /** Median emulated request latency of the reports. */
  readonly requestLatencyMs: number | undefined;
  readonly failures: readonly string[];
  readonly warnings: readonly string[];
}

export interface PassVerdict {
  readonly results: readonly PageResult[];
  readonly failures: readonly string[];
  readonly warnings: readonly string[];
}

/** The guards on one run: it must end where it should, without an error, under the expected throttling. */
function runFailures(plan: PagePlan, run: RunMetrics): string[] {
  const failures: string[] = [];
  if (run.runtimeError !== undefined) {
    failures.push(`${plan.requested}: Lighthouse runtime error ${run.runtimeError}`);
  }
  if (!plan.finalPath.test(run.finalPath)) {
    failures.push(
      `${plan.requested}: ended on ${run.finalPath}, expected ${String(plan.finalPath)} (the page measured is not the page asked for)`,
    );
  }
  if (run.throttlingMethod !== REQUIRED_THROTTLING_METHOD || run.requestLatencyMs === undefined) {
    failures.push(
      `${plan.requested}: throttling is ${String(run.throttlingMethod)} with requestLatencyMs ${String(run.requestLatencyMs)}, expected ${REQUIRED_THROTTLING_METHOD} with a request latency (the preset changed)`,
    );
  }
  return failures;
}

/** LCP: an error above the limit, else a warning above the baseline factor. */
function lcpFindings(
  plan: PagePlan,
  lcp: Spread | undefined,
): { failures: string[]; warnings: string[] } {
  if (lcp === undefined)
    return { failures: [`${plan.requested}: no lcp value in the runs`], warnings: [] };
  if (lcp.median > LCP_MAX_MS) {
    return {
      failures: [
        `${plan.requested}: median lcp ${lcp.median.toFixed(0)}ms is over ${String(LCP_MAX_MS)}ms`,
      ],
      warnings: [],
    };
  }
  const warnAbove = plan.lcpBaselineMs * LCP_BASELINE_FACTOR;
  const warnings =
    lcp.median > warnAbove
      ? [
          `${plan.requested}: median lcp ${lcp.median.toFixed(0)}ms is over ${String(LCP_BASELINE_FACTOR)} x the runner baseline ${String(plan.lcpBaselineMs)}ms (${warnAbove.toFixed(0)}ms)`,
        ]
      : [];
  return { failures: [], warnings };
}

function clsFailures(plan: PagePlan, cls: number | undefined): string[] {
  if (cls === undefined) return [`${plan.requested}: no cls value in the runs`];
  return cls > CLS_MAX
    ? [`${plan.requested}: median cls ${cls.toFixed(3)} is over ${String(CLS_MAX)}`]
    : [];
}

/** Judges one URL from every run of the pass; only the runs that asked for `plan.requested` count. */
export function judgePage(plan: PagePlan, all: readonly RunMetrics[]): PageResult {
  const runs = all.filter((run) => run.requestedPath === plan.requested);
  const failures: string[] = [];
  if (runs.length !== RUNS_PER_URL) {
    failures.push(
      `${plan.requested}: ${String(runs.length)} runs, expected ${String(RUNS_PER_URL)}`,
    );
  }
  for (const run of runs) failures.push(...runFailures(plan, run));
  const lcp = spread(definedNumbers(runs.map((run) => run.lcp)));
  const cls = median(definedNumbers(runs.map((run) => run.cls)));
  const lcpResult = lcpFindings(plan, lcp);
  return {
    requested: plan.requested,
    baselineLcpMs: plan.lcpBaselineMs,
    finals: [...new Set(runs.map((run) => run.finalPath))],
    runs: runs.length,
    lcp,
    cls,
    serverResponse: median(definedNumbers(runs.map((run) => run.serverResponse))),
    requestLatencyMs: median(definedNumbers(runs.map((run) => run.requestLatencyMs))),
    failures: [...failures, ...lcpResult.failures, ...clsFailures(plan, cls)],
    warnings: lcpResult.warnings,
  };
}

/** Judges every URL of a pass. */
export function judgePass(plans: readonly PagePlan[], runs: readonly RunMetrics[]): PassVerdict {
  const results = plans.map((plan) => judgePage(plan, runs));
  return {
    results,
    failures: results.flatMap((result) => result.failures),
    warnings: results.flatMap((result) => result.warnings),
  };
}
