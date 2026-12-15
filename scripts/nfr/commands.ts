import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { GUEST_PLANS, PROBES, SIGNED_IN_PLANS, DIARY_PLAN, isProbeName } from "./budgets.ts";
import { estimateEntryLcp } from "./entry.ts";
import { judgePage, judgePass } from "./judge.ts";
import {
  judgeProbe,
  judgeProbes,
  measure,
  readProbeRecords,
  sessionReadCostMs,
  writeProbeRecord,
} from "./probes.ts";
import { renderInformation, renderPass, renderProbes } from "./report.ts";
import { readRuns } from "./runs.ts";
import { readSessionCookie, redactDirectory, secretForms, withSession } from "./session.ts";

// One function per command of `scripts/nfr-lighthouse.ts`. Each takes the command's arguments and
// returns the exit code. Messages name files and URLs, never the session value.

export type Command = (args: readonly string[]) => number | Promise<number>;

function requiredArg(args: readonly string[], index: number, what: string): string {
  const value = args[index];
  if (value === undefined) throw new Error(`Missing argument: ${what}`);
  return value;
}

/** `config <base-config> <header-file> <output>`: the Lighthouse CI config with the session added. */
export function runConfig(args: readonly string[]): number {
  const base: unknown = JSON.parse(readFileSync(requiredArg(args, 0, "base config"), "utf8"));
  const cookie = readSessionCookie(requiredArg(args, 1, "header file"));
  const output = requiredArg(args, 2, "output");
  writeFileSync(output, JSON.stringify(withSession(base, cookie)), { mode: 0o600 });
  return 0;
}

/** `mask <header-file>`: asks the runner to mask every spelling of the session. Prints only the workflow commands. */
export function runMask(args: readonly string[]): number {
  const cookie = readSessionCookie(requiredArg(args, 0, "header file"));
  for (const form of secretForms(cookie.value)) console.log(`::add-mask::${form}`);
  return 0;
}

/** `redact <directory> <header-file>`: strips the session from every file; exit 1 if any copy is left. */
export function runRedact(args: readonly string[]): number {
  const cookie = readSessionCookie(requiredArg(args, 1, "header file"));
  const left = redactDirectory(requiredArg(args, 0, "directory"), cookie.value);
  for (const file of left) console.error(`nfr-lighthouse: the session value is still in ${file}`);
  return left.length > 0 ? 1 : 0;
}

/**
 * `probe <name> <base-url> <output-directory> [<header-file>]`: times one URL (see `PROBES`) and writes
 * its record. A signed-in probe needs the header file; a guest probe refuses it, so a session is never
 * sent where it is not meant. Exit 1 on a wrong status, a median over the limit or a failed request.
 */
export async function runProbe(args: readonly string[]): Promise<number> {
  const name = requiredArg(args, 0, "probe name");
  if (!isProbeName(name)) throw new Error(`Unknown probe: ${name}`);
  const headerFile = args[3];
  if (PROBES[name].signedIn !== (headerFile !== undefined)) {
    throw new Error(
      `Probe ${name} ${PROBES[name].signedIn ? "needs" : "does not take"} a header file.`,
    );
  }
  const session = headerFile === undefined ? undefined : readSessionCookie(headerFile);
  const record = await measure(name, requiredArg(args, 1, "base url"), session);
  writeProbeRecord(requiredArg(args, 2, "output directory"), record);
  const verdict = judgeProbe(name, record);
  const result =
    verdict.failures.length > 0 ? "FAIL" : verdict.warnings.length > 0 ? "WARN" : "PASS";
  console.log(
    `probe ${name} ${PROBES[name].path}: status ${String(record.status)} (expected ${String(PROBES[name].expectedStatus)}), median ${record.medianMs?.toFixed(0) ?? "n/a"} ms: ${result}`,
  );
  for (const finding of [...verdict.failures, ...verdict.warnings]) console.log(finding);
  return verdict.failures.length > 0 ? 1 : 0;
}

/**
 * `summary <guest-dir> <signed-in-dir> <probe-dir> [<markdown-output>]`: judges both Lighthouse passes
 * and every probe, prints the tables and fails on any error. Returns 1 on any failure.
 */
export function runSummary(args: readonly string[]): number {
  const signedInRuns = readRuns(requiredArg(args, 1, "signed-in directory"));
  const guest = judgePass(GUEST_PLANS, readRuns(requiredArg(args, 0, "guest directory")));
  const signedIn = judgePass(SIGNED_IN_PLANS, signedInRuns);
  const records = readProbeRecords(requiredArg(args, 2, "probe directory"));
  const probes = judgeProbes(records);
  const entryEstimate = estimateEntryLcp(judgePage(DIARY_PLAN, signedInRuns), records.entry);
  const markdown = [
    renderPass("Guest pass (error: LCP, CLS)", guest.results),
    renderPass("Signed-in pass (the Diary, error: LCP, CLS)", signedIn.results),
    renderProbes(records),
    renderInformation(sessionReadCostMs(records), entryEstimate),
  ].join("\n\n");
  console.log(markdown);
  const stepSummary = process.env["GITHUB_STEP_SUMMARY"];
  if (stepSummary !== undefined && stepSummary !== "")
    writeFileSync(stepSummary, `${markdown}\n`, { flag: "a" });
  const output = args[3];
  if (output !== undefined) {
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(output, `${markdown}\n`);
  }
  for (const warning of [...guest.warnings, ...signedIn.warnings, ...probes.warnings])
    console.log(`WARN ${warning}`);
  const failures = [...guest.failures, ...signedIn.failures, ...probes.failures];
  for (const failure of failures) console.error(`FAIL ${failure}`);
  return failures.length > 0 ? 1 : 0;
}

export const COMMANDS: Readonly<Record<string, Command>> = {
  config: runConfig,
  mask: runMask,
  redact: runRedact,
  probe: runProbe,
  summary: runSummary,
};
