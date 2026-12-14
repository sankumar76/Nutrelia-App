import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  DATED_DIARY,
  PROBES,
  PROBE_NAMES,
  PROBE_SAMPLES,
  PROBE_TIMEOUT_MS,
  PROBE_WARMUPS,
  SERVER_RESPONSE_MAX_MS,
  SERVER_RESPONSE_WARN_MS,
  type ProbeName,
} from "./budgets.ts";
import { median, readField } from "./runs.ts";
import type { SessionCookie } from "./session.ts";

// Unthrottled server response, judged here instead of Lighthouse's `server-response-time` (PRF-04,
// architecture v1.0.11 R3): the median of timed requests to each URL, from the time the request is
// sent to the time the response headers arrive. `nfr.yml` runs one probe per `ProbeName`.

/** What one probe saw; written as JSON next to the other probes and read by the summary. */
export interface ProbeRecord {
  readonly name: ProbeName;
  readonly status: number | undefined;
  /** Path of the `Location` header; empty when there is none. */
  readonly location: string;
  readonly medianMs: number | undefined;
  /** Why the probe could not measure (a timeout, a refused connection); never holds a header value. */
  readonly error: string | undefined;
}

export interface ProbeVerdict {
  readonly failures: readonly string[];
  readonly warnings: readonly string[];
}

/** Milliseconds from sending one request to receiving its response headers (redirects are not followed). */
export async function timeToHeaders(
  url: string,
  headers: Record<string, string>,
  timeoutMs: number,
): Promise<{ status: number; ms: number; location: string }> {
  const start = performance.now();
  const response = await fetch(url, {
    redirect: "manual",
    headers,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const ms = performance.now() - start;
  await response.body?.cancel();
  return { status: response.status, ms, location: response.headers.get("location") ?? "" };
}

/**
 * Sends `PROBE_WARMUPS` requests that are discarded, then `PROBE_SAMPLES` that are timed. A failed
 * request ends the probe: the record says so and the probe fails (a timeout is a failure, PRF-04).
 */
export async function measure(
  name: ProbeName,
  baseUrl: string,
  session: SessionCookie | undefined,
  timeoutMs: number = PROBE_TIMEOUT_MS,
): Promise<ProbeRecord> {
  const spec = PROBES[name];
  const url = new URL(spec.path, baseUrl).toString();
  const headers = session === undefined ? {} : { Cookie: `${session.name}=${session.value}` };
  const samples: number[] = [];
  let last = { status: 0, location: "" };
  try {
    for (let i = 0; i < PROBE_WARMUPS + PROBE_SAMPLES; i += 1) {
      const sample = await timeToHeaders(url, headers, timeoutMs);
      const location = sample.location === "" ? "" : new URL(sample.location, url).pathname;
      last = { status: sample.status, location };
      if (i >= PROBE_WARMUPS) samples.push(sample.ms);
    }
  } catch (error) {
    const reason = error instanceof Error ? error.name : "failed";
    return {
      name,
      status: undefined,
      location: "",
      medianMs: undefined,
      error: `request ${reason}`,
    };
  }
  return { name, ...last, medianMs: median(samples), error: undefined };
}

/** Where the record of one probe is written. */
export function recordPath(dir: string, name: ProbeName): string {
  return join(dir, `${name}.json`);
}

export function writeProbeRecord(dir: string, record: ProbeRecord): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(recordPath(dir, record.name), JSON.stringify(record));
}

/** The record of a probe, or undefined when it is missing or malformed. */
export function readProbeRecord(dir: string, name: ProbeName): ProbeRecord | undefined {
  const file = recordPath(dir, name);
  if (!existsSync(file)) return undefined;
  const raw: unknown = JSON.parse(readFileSync(file, "utf8"));
  const status = readField(raw, "status");
  const medianMs = readField(raw, "medianMs");
  const location = readField(raw, "location");
  const error = readField(raw, "error");
  if (readField(raw, "name") !== name) return undefined;
  return {
    name,
    status: typeof status === "number" ? status : undefined,
    location: typeof location === "string" ? location : "",
    medianMs: typeof medianMs === "number" ? medianMs : undefined,
    error: typeof error === "string" ? error : undefined,
  };
}

/**
 * One probe against its limits: the exact status (and, for the entry point, a `Location` that is a
 * dated Diary, never /login) and the median at most `SERVER_RESPONSE_MAX_MS` are errors; a median
 * above `SERVER_RESPONSE_WARN_MS` is a warning.
 */
export function judgeProbe(name: ProbeName, record: ProbeRecord | undefined): ProbeVerdict {
  const spec = PROBES[name];
  if (record === undefined) return { failures: [`probe ${name}: no result`], warnings: [] };
  if (record.error !== undefined || record.medianMs === undefined) {
    return { failures: [`probe ${name}: ${record.error ?? "no timing"}`], warnings: [] };
  }
  const failures: string[] = [];
  if (record.status !== spec.expectedStatus) {
    failures.push(
      `probe ${name}: answered ${String(record.status)}, expected ${String(spec.expectedStatus)}`,
    );
  }
  if (name === "entry" && !DATED_DIARY.test(record.location)) {
    failures.push(
      `probe ${name}: redirects to ${record.location}, expected /diary/<date> (not /login)`,
    );
  }
  const ms = record.medianMs.toFixed(0);
  if (record.medianMs > SERVER_RESPONSE_MAX_MS) {
    failures.push(`probe ${name}: median ${ms} ms is over ${String(SERVER_RESPONSE_MAX_MS)} ms`);
  }
  const warnings =
    record.medianMs > SERVER_RESPONSE_WARN_MS && record.medianMs <= SERVER_RESPONSE_MAX_MS
      ? [`probe ${name}: median ${ms} ms is over the ${String(SERVER_RESPONSE_WARN_MS)} ms warning`]
      : [];
  return { failures, warnings };
}

/** Reads the record of every probe in `dir` (undefined where one is missing). */
export function readProbeRecords(dir: string): Record<ProbeName, ProbeRecord | undefined> {
  return {
    register: readProbeRecord(dir, "register"),
    login: readProbeRecord(dir, "login"),
    "not-found": readProbeRecord(dir, "not-found"),
    diary: readProbeRecord(dir, "diary"),
    entry: readProbeRecord(dir, "entry"),
  };
}

/** Judges every probe. */
export function judgeProbes(records: Record<ProbeName, ProbeRecord | undefined>): ProbeVerdict {
  const verdicts = PROBE_NAMES.map((name) => judgeProbe(name, records[name]));
  return {
    failures: verdicts.flatMap((verdict) => verdict.failures),
    warnings: verdicts.flatMap((verdict) => verdict.warnings),
  };
}

/** The cost NUT-17 added to the Diary (the session read): the Diary probe minus the `/login` probe, ms. For information. */
export function sessionReadCostMs(
  records: Record<ProbeName, ProbeRecord | undefined>,
): number | undefined {
  const diary = records.diary?.medianMs;
  const login = records.login?.medianMs;
  return diary === undefined || login === undefined ? undefined : diary - login;
}
