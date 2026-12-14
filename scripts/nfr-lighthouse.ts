import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Helpers for `.github/workflows/nfr.yml` (C51, GitHub #70, architecture section 7 "nfr.yml measures
// the signed-in Diary"). Test tooling only: nothing here ships. Four jobs, each a CLI command:
//   config  merges the saved session into a runtime Lighthouse CI config (never committed),
//   redact  strips the session value from every report before upload and fails if any is left,
//   probe   times the time-to-first-byte of one URL (used for the 404, which Lighthouse refuses),
//   summary judges the 3-run medians and the final URL of every run against the budgets.
// The session value is never printed. Messages name files and URLs only.

/** `Cookie: name=value`, the line `e2e/nfr/session.ts` saves and `curl -H @file` reads. */
const HEADER_PATTERN = /^Cookie: ([^=;\s]+)=(\S+)\s*$/;

export interface SessionCookie {
  readonly name: string;
  readonly value: string;
}

/** Reads the saved header file. Throws a message that names the file, never its content. */
export function readSessionCookie(headerFile: string): SessionCookie {
  const match = HEADER_PATTERN.exec(readFileSync(headerFile, "utf8"));
  if (match?.[1] === undefined || match[2] === undefined) {
    throw new Error(`${headerFile} does not hold one "Cookie: name=value" line.`);
  }
  return { name: match[1], value: match[2] };
}

/**
 * The runtime config of the signed-in pass: the committed config plus `extraHeaders`. Lighthouse CI
 * takes `extraHeaders` as a JSON string, and it applies to every URL of the run (hence two passes).
 */
export function withSession(baseConfig: unknown, cookie: SessionCookie): unknown {
  if (typeof baseConfig !== "object" || baseConfig === null) {
    throw new Error("The Lighthouse CI config is not a JSON object.");
  }
  const ci: unknown = Reflect.get(baseConfig, "ci");
  const collect: unknown =
    typeof ci === "object" && ci !== null ? Reflect.get(ci, "collect") : undefined;
  const settings: unknown =
    typeof collect === "object" && collect !== null ? Reflect.get(collect, "settings") : undefined;
  if (typeof ci !== "object" || ci === null || typeof collect !== "object" || collect === null) {
    throw new Error("The Lighthouse CI config has no ci.collect section.");
  }
  const extraHeaders = JSON.stringify({ Cookie: `${cookie.name}=${cookie.value}` });
  return {
    ...baseConfig,
    ci: {
      ...ci,
      collect: {
        ...collect,
        settings: {
          ...(typeof settings === "object" && settings !== null ? settings : {}),
          extraHeaders,
        },
      },
    },
  };
}

/** Every spelling of the value a report could hold: raw, JSON-escaped, URL-encoded and decoded. */
export function secretForms(value: string): string[] {
  const forms = new Set<string>([value, JSON.stringify(value).slice(1, -1)]);
  forms.add(encodeURIComponent(value));
  try {
    forms.add(decodeURIComponent(value));
  } catch {
    // Not URL-encoded: the raw form above already covers it.
  }
  // Longest first, so a form that contains another is replaced whole.
  return [...forms].filter((form) => form.length > 0).sort((a, b) => b.length - a.length);
}

export function redactText(text: string, value: string): string {
  return secretForms(value).reduce((out, form) => out.split(form).join("[redacted]"), text);
}

export function containsSecret(text: string, value: string): boolean {
  return secretForms(value).some((form) => text.includes(form));
}

/** Every file under `dir`, recursively. */
export function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path];
  });
}

/** Rewrites each file that holds the value, then re-reads them all. Returns files still holding it. */
export function redactDirectory(dir: string, value: string): string[] {
  for (const file of listFiles(dir)) {
    const text = readFileSync(file, "utf8");
    if (containsSecret(text, value)) writeFileSync(file, redactText(text, value));
  }
  return listFiles(dir).filter((file) => containsSecret(readFileSync(file, "utf8"), value));
}

// ---------------------------------------------------------------------------------------------
// Judging the runs

export type Level = "error" | "warn";

export interface Limit {
  readonly max: number;
  readonly level: Level;
}

/** What one URL is held to. `lcp` is in ms, `cls` is unitless, `ttfb` (server response) in ms. */
export interface PagePlan {
  /** The path Lighthouse is asked for. */
  readonly requested: string;
  /** The path every run must end on: a silent redirect to /login must never pass (C51). */
  readonly finalPath: RegExp;
  readonly lcp: Limit;
  readonly cls: Limit;
  readonly ttfb: Limit;
}

export const RUNS_PER_URL = 3;

const ERROR_SET = {
  lcp: { max: 2000, level: "error" },
  cls: { max: 0.1, level: "error" },
  ttfb: { max: 600, level: "error" },
} as const satisfies Pick<PagePlan, "lcp" | "cls" | "ttfb">;

/** Guest pass: pages a guest can open. Each must answer where it was asked (no redirect). */
export const GUEST_PLANS: readonly PagePlan[] = [
  { requested: "/register", finalPath: /^\/register$/, ...ERROR_SET },
  { requested: "/login", finalPath: /^\/login$/, ...ERROR_SET },
];

/**
 * Signed-in pass. The Diary at the fixed binding NFR-01 URL keeps the error-level set (a miss is
 * the NFR-01 Major, a Sev-2 by the C38 rule). `/` is the entry point: the Diary budget plus one
 * redirect, at warn level (architecture section 7, D-024 (3) option ii).
 */
export const SIGNED_IN_PLANS: readonly PagePlan[] = [
  { requested: "/diary/2026-11-18", finalPath: /^\/diary\//, ...ERROR_SET },
  {
    requested: "/",
    finalPath: /^\/diary\/\d{4}-\d{2}-\d{2}$/,
    lcp: { max: 2600, level: "warn" },
    cls: { max: 0.1, level: "warn" },
    ttfb: { max: 600, level: "warn" },
  },
];

export interface RunMetrics {
  readonly requestedPath: string;
  readonly finalPath: string;
  readonly lcp: number | undefined;
  readonly cls: number | undefined;
  readonly ttfb: number | undefined;
  readonly runtimeError: string | undefined;
}

function field(value: unknown, name: string): unknown {
  return typeof value === "object" && value !== null ? Reflect.get(value, name) : undefined;
}

function numericAudit(lhr: unknown, id: string): number | undefined {
  const value = field(field(field(lhr, "audits"), id), "numericValue");
  return typeof value === "number" ? value : undefined;
}

function pathOf(url: unknown): string | undefined {
  if (typeof url !== "string") return undefined;
  try {
    return new URL(url).pathname;
  } catch {
    return undefined;
  }
}

/** One Lighthouse result, or undefined for any other JSON file (the LHCI manifest). */
export function readRun(raw: unknown): RunMetrics | undefined {
  const requestedPath = pathOf(field(raw, "requestedUrl"));
  const finalUrl = field(raw, "finalDisplayedUrl") ?? field(raw, "finalUrl");
  const finalPath = pathOf(finalUrl);
  if (requestedPath === undefined || finalPath === undefined) return undefined;
  const error: unknown = field(field(raw, "runtimeError"), "code");
  return {
    requestedPath,
    finalPath,
    lcp: numericAudit(raw, "largest-contentful-paint"),
    cls: numericAudit(raw, "cumulative-layout-shift"),
    ttfb: numericAudit(raw, "server-response-time"),
    runtimeError: typeof error === "string" && error !== "NO_ERROR" ? error : undefined,
  };
}

/** Reads every Lighthouse result in a directory written by `lhci upload --target filesystem`. */
export function readRuns(dir: string): RunMetrics[] {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".json"))
    .flatMap((name) => {
      const run = readRun(JSON.parse(readFileSync(join(dir, name), "utf8")) as unknown);
      return run === undefined ? [] : [run];
    });
}

export function median(values: readonly number[]): number | undefined {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const low = sorted[middle - 1];
  const high = sorted[middle];
  if (high === undefined) return undefined;
  return sorted.length % 2 === 1 || low === undefined ? high : (low + high) / 2;
}

export interface PageResult {
  readonly requested: string;
  readonly finals: readonly string[];
  readonly runs: number;
  readonly lcp: number | undefined;
  readonly cls: number | undefined;
  readonly ttfb: number | undefined;
  readonly failures: readonly string[];
  readonly warnings: readonly string[];
}

function present(values: readonly (number | undefined)[]): number[] {
  return values.filter((value): value is number => value !== undefined);
}

/** Judges one URL: the guards on every run first, then the medians against the limits. */
export function judgePage(plan: PagePlan, all: readonly RunMetrics[]): PageResult {
  const runs = all.filter((run) => run.requestedPath === plan.requested);
  const failures: string[] = [];
  const warnings: string[] = [];
  if (runs.length !== RUNS_PER_URL) {
    failures.push(
      `${plan.requested}: ${String(runs.length)} runs, expected ${String(RUNS_PER_URL)}`,
    );
  }
  for (const run of runs) {
    if (run.runtimeError !== undefined) {
      failures.push(`${plan.requested}: Lighthouse runtime error ${run.runtimeError}`);
    }
    if (!plan.finalPath.test(run.finalPath)) {
      failures.push(
        `${plan.requested}: ended on ${run.finalPath}, expected ${String(plan.finalPath)} (the page measured is not the page asked for)`,
      );
    }
  }
  const medians = {
    lcp: median(present(runs.map((run) => run.lcp))),
    cls: median(present(runs.map((run) => run.cls))),
    ttfb: median(present(runs.map((run) => run.ttfb))),
  };
  for (const [metric, unit] of [
    ["lcp", "ms"],
    ["cls", ""],
    ["ttfb", "ms"],
  ] as const) {
    const limit = plan[metric];
    const value = medians[metric];
    if (value === undefined) {
      failures.push(`${plan.requested}: no ${metric} value in the runs`);
    } else if (value > limit.max) {
      const text = `${plan.requested}: median ${metric} ${value.toFixed(metric === "cls" ? 3 : 0)}${unit} is over ${String(limit.max)}${unit}`;
      (limit.level === "error" ? failures : warnings).push(text);
    }
  }
  return {
    requested: plan.requested,
    finals: [...new Set(runs.map((run) => run.finalPath))],
    runs: runs.length,
    ...medians,
    failures,
    warnings,
  };
}

function cell(value: number | undefined, digits: number): string {
  return value === undefined ? "n/a" : value.toFixed(digits);
}

/** A markdown table of the medians (GitHub step summary, test report). */
export function renderTable(
  title: string,
  plans: readonly PagePlan[],
  results: readonly PageResult[],
): string {
  const lines = [
    `### ${title}`,
    "",
    "| URL asked | Final URL | Runs | LCP median (ms) | CLS median | Server response / TTFB median (ms) | Result |",
    "|---|---|---|---|---|---|---|",
  ];
  results.forEach((result, index) => {
    const plan = plans[index];
    const state =
      result.failures.length > 0 ? "FAIL" : result.warnings.length > 0 ? "WARN" : "PASS";
    const budget =
      plan === undefined
        ? ""
        : ` (budget ${String(plan.lcp.max)} / ${String(plan.cls.max)} / ${String(plan.ttfb.max)}, ${plan.lcp.level})`;
    lines.push(
      `| \`${result.requested}\`${budget} | ${result.finals.map((path) => `\`${path}\``).join(", ")} | ${String(result.runs)} | ${cell(result.lcp, 0)} | ${cell(result.cls, 3)} | ${cell(result.ttfb, 0)} | ${state} |`,
    );
  });
  return lines.join("\n");
}

export interface PassVerdict {
  readonly markdown: string;
  readonly failures: readonly string[];
  readonly warnings: readonly string[];
}

export function judgePass(
  title: string,
  plans: readonly PagePlan[],
  runs: readonly RunMetrics[],
): PassVerdict {
  const results = plans.map((plan) => judgePage(plan, runs));
  return {
    markdown: renderTable(title, plans, results),
    failures: results.flatMap((result) => result.failures),
    warnings: results.flatMap((result) => result.warnings),
  };
}

// ---------------------------------------------------------------------------------------------
// Time to first byte of one URL (the 404, which Lighthouse refuses to audit)

export interface ProbeResult {
  readonly status: number;
  readonly median: number;
  readonly samples: readonly number[];
}

/** Milliseconds from sending the request to receiving the response headers. */
export async function timeToHeaders(url: string): Promise<{ status: number; ms: number }> {
  const start = performance.now();
  const response = await fetch(url, { redirect: "manual" });
  const ms = performance.now() - start;
  await response.body?.cancel();
  return { status: response.status, ms };
}

/** `warmups` requests are discarded (function start-up, connection set-up), then `count` are timed. */
export async function probe(url: string, count: number, warmups: number): Promise<ProbeResult> {
  let status = 0;
  const samples: number[] = [];
  for (let i = 0; i < warmups + count; i += 1) {
    const sample = await timeToHeaders(url);
    status = sample.status;
    if (i >= warmups) samples.push(sample.ms);
  }
  return { status, median: median(samples) ?? Number.NaN, samples };
}

// ---------------------------------------------------------------------------------------------
// CLI

function arg(args: readonly string[], index: number, what: string): string {
  const value = args[index];
  if (value === undefined) throw new Error(`Missing argument: ${what}`);
  return value;
}

const PROBE_BUDGET_MS = 600;

async function main(argv: readonly string[]): Promise<number> {
  const [command, ...args] = argv;
  if (command === "config") {
    const base = JSON.parse(readFileSync(arg(args, 0, "base config"), "utf8")) as unknown;
    const cookie = readSessionCookie(arg(args, 1, "header file"));
    writeFileSync(arg(args, 2, "output"), JSON.stringify(withSession(base, cookie)), {
      mode: 0o600,
    });
    return 0;
  }
  if (command === "mask") {
    // Registers the value with the runner's log masking. Prints only the workflow command.
    const cookie = readSessionCookie(arg(args, 0, "header file"));
    for (const form of secretForms(cookie.value)) console.log(`::add-mask::${form}`);
    return 0;
  }
  if (command === "redact") {
    const cookie = readSessionCookie(arg(args, 1, "header file"));
    const left = redactDirectory(arg(args, 0, "directory"), cookie.value);
    for (const file of left) console.error(`nfr-lighthouse: the session value is still in ${file}`);
    return left.length > 0 ? 1 : 0;
  }
  if (command === "probe") {
    const url = arg(args, 0, "url");
    const expected = Number(arg(args, 1, "expected status"));
    const result = await probe(url, 10, 2);
    const ok = result.status === expected && result.median <= PROBE_BUDGET_MS;
    console.log(
      `probe ${url}: status ${String(result.status)} (expected ${String(expected)}), median TTFB ${result.median.toFixed(0)} ms of ${String(result.samples.length)} warm requests (budget ${String(PROBE_BUDGET_MS)} ms): ${ok ? "PASS" : "FAIL"}`,
    );
    return ok ? 0 : 1;
  }
  if (command === "summary") {
    const guest = judgePass(
      "Guest pass (error-level)",
      GUEST_PLANS,
      readRuns(arg(args, 0, "guest dir")),
    );
    const signedIn = judgePass(
      "Signed-in pass (Diary error-level, `/` warn-level)",
      SIGNED_IN_PLANS,
      readRuns(arg(args, 1, "signed-in dir")),
    );
    const markdown = [guest.markdown, "", signedIn.markdown].join("\n");
    console.log(markdown);
    const summaryFile = process.env["GITHUB_STEP_SUMMARY"];
    if (summaryFile !== undefined && summaryFile !== "")
      writeFileSync(summaryFile, `${markdown}\n`, { flag: "a" });
    if (args[2] !== undefined) writeFileSync(args[2], `${markdown}\n`);
    for (const warning of [...guest.warnings, ...signedIn.warnings]) console.log(`WARN ${warning}`);
    const failures = [...guest.failures, ...signedIn.failures];
    for (const failure of failures) console.error(`FAIL ${failure}`);
    return failures.length > 0 ? 1 : 0;
  }
  throw new Error(`Unknown command: ${String(command)} (config, mask, redact, probe, summary)`);
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then(
    (code) => {
      process.exit(code);
    },
    (error: unknown) => {
      console.error(`nfr-lighthouse: ${error instanceof Error ? error.message : "failed"}`);
      process.exit(1);
    },
  );
}
