import {
  ENTRY_ESTIMATE_LABEL_MS,
  LCP_BASELINE_FACTOR,
  PROBES,
  PROBE_NAMES,
  SERVER_RESPONSE_MAX_MS,
  SERVER_RESPONSE_WARN_MS,
  type ProbeName,
} from "./budgets.ts";
import type { PageResult } from "./judge.ts";
import { judgeProbe, type ProbeRecord } from "./probes.ts";

// The markdown of `summary.md` and the GitHub step summary. Pure: it only formats what was judged.

function formatCell(value: number | undefined, digits: number): string {
  return value === undefined ? "n/a" : value.toFixed(digits);
}

function state(failures: readonly string[], warnings: readonly string[]): string {
  if (failures.length > 0) return "FAIL";
  return warnings.length > 0 ? "WARN" : "PASS";
}

/** The table of one Lighthouse pass: min, median and max LCP, CLS median, the diagnostic server response. */
export function renderPass(title: string, results: readonly PageResult[]): string {
  const rows = results.map((result) => {
    const lcp = result.lcp;
    const spread = `${formatCell(lcp?.min, 0)} / ${formatCell(lcp?.median, 0)} / ${formatCell(lcp?.max, 0)}`;
    const warnAbove = (result.baselineLcpMs * LCP_BASELINE_FACTOR).toFixed(0);
    return `| \`${result.requested}\` | ${result.finals.map((path) => `\`${path}\``).join(", ")} | ${String(result.runs)} | ${spread} | ${warnAbove} | ${formatCell(result.cls, 3)} | ${formatCell(result.serverResponse, 0)} | ${state(result.failures, result.warnings)} |`;
  });
  return [
    `### ${title}`,
    "",
    "| URL asked | Final URL | Runs | LCP min / median / max (ms) | LCP warn above (ms, 1.2 x baseline) | CLS median | Lighthouse server response (diagnostic, includes the emulated request latency) (ms) | Result |",
    "|---|---|---|---|---|---|---|---|",
    ...rows,
  ].join("\n");
}

/** The probe table: every URL's unthrottled server response against the 600 ms error and 200 ms warning. */
export function renderProbes(records: Record<ProbeName, ProbeRecord | undefined>): string {
  const rows = PROBE_NAMES.map((name) => {
    const record = records[name];
    const verdict = judgeProbe(name, record);
    const spec = PROBES[name];
    const seen = record?.error ?? String(record?.status ?? "n/a");
    const location = name === "entry" && record !== undefined ? ` to \`${record.location}\`` : "";
    return `| ${name} | \`${spec.path}\`${spec.signedIn ? " (session)" : ""} | ${seen} (expected ${String(spec.expectedStatus)})${location} | ${formatCell(record?.medianMs, 0)} | ${state(verdict.failures, verdict.warnings)} |`;
  });
  return [
    `### Unthrottled server response probes (error above ${String(SERVER_RESPONSE_MAX_MS)} ms, warning above ${String(SERVER_RESPONSE_WARN_MS)} ms)`,
    "",
    "| Probe | URL | Status | Median (ms) | Result |",
    "|---|---|---|---|---|",
    ...rows,
  ].join("\n");
}

/** Information lines under the probe table: the session-read cost and the entry-point LCP estimate. */
export function renderInformation(
  sessionReadCost: number | undefined,
  entryEstimate: number | undefined,
): string {
  return [
    "### Information (never fails)",
    "",
    `- Session-read cost (Diary probe minus \`/login\` probe): ${formatCell(sessionReadCost, 1)} ms.`,
    `- Entry point \`/\` LCP, estimate (Diary LCP median + emulated request latency + \`/\` hop median): ${formatCell(entryEstimate, 0)} ms. Estimate; cannot fail on its own; not evidence about \`/\`. The ${String(ENTRY_ESTIMATE_LABEL_MS)} ms figure of v1.0.9 is a label only. Lighthouse cannot measure \`/\`: a Cookie sent through \`extraHeaders\` does not carry across the redirect.`,
  ].join("\n");
}
