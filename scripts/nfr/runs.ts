import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// Reading the Lighthouse results that `lhci upload --target filesystem` writes, and the statistics
// taken over the runs of one URL. Every value is read defensively: a missing field is `undefined`.

/** One Lighthouse run, reduced to what `nfr.yml` judges. */
export interface RunMetrics {
  readonly requestedPath: string;
  readonly finalPath: string;
  /** Largest Contentful Paint, ms. */
  readonly lcp: number | undefined;
  /** Cumulative Layout Shift. */
  readonly cls: number | undefined;
  /** Lighthouse `server-response-time`, ms. A diagnostic: under devtools throttling it includes `requestLatencyMs`. */
  readonly serverResponse: number | undefined;
  readonly runtimeError: string | undefined;
  readonly throttlingMethod: string | undefined;
  /** The emulated latency added to every request, ms. */
  readonly requestLatencyMs: number | undefined;
}

export interface Spread {
  readonly min: number;
  readonly median: number;
  readonly max: number;
}

/** Reads `name` from an object of unknown shape; `undefined` when it is not there. */
export function readField(value: unknown, name: string): unknown {
  return typeof value === "object" && value !== null ? Reflect.get(value, name) : undefined;
}

function numericAudit(report: unknown, id: string): number | undefined {
  const value = readField(readField(readField(report, "audits"), id), "numericValue");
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

function stringOrUndefined(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function numberOrUndefined(value: unknown): number | undefined {
  return typeof value === "number" ? value : undefined;
}

/** One Lighthouse result, or undefined for any other JSON file (the Lighthouse CI manifest). */
export function readRun(raw: unknown): RunMetrics | undefined {
  const requestedPath = pathOf(readField(raw, "requestedUrl"));
  const finalPath = pathOf(readField(raw, "finalDisplayedUrl") ?? readField(raw, "finalUrl"));
  if (requestedPath === undefined || finalPath === undefined) return undefined;
  const settings = readField(raw, "configSettings");
  const error = stringOrUndefined(readField(readField(raw, "runtimeError"), "code"));
  return {
    requestedPath,
    finalPath,
    lcp: numericAudit(raw, "largest-contentful-paint"),
    cls: numericAudit(raw, "cumulative-layout-shift"),
    serverResponse: numericAudit(raw, "server-response-time"),
    runtimeError: error === "NO_ERROR" ? undefined : error,
    throttlingMethod: stringOrUndefined(readField(settings, "throttlingMethod")),
    requestLatencyMs: numberOrUndefined(
      readField(readField(settings, "throttling"), "requestLatencyMs"),
    ),
  };
}

/** Reads every Lighthouse result in a directory; an absent directory has none. */
export function readRuns(dir: string): RunMetrics[] {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".json"))
    .flatMap((name) => {
      const run = readRun(JSON.parse(readFileSync(join(dir, name), "utf8")) as unknown);
      return run === undefined ? [] : [run];
    });
}

/** The values that are numbers, in order. */
export function definedNumbers(values: readonly (number | undefined)[]): number[] {
  return values.filter((value): value is number => value !== undefined);
}

/** The middle value (the mean of the middle two of an even count); undefined for none. */
export function median(values: readonly number[]): number | undefined {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const high = sorted[middle];
  if (high === undefined) return undefined;
  const low = sorted[middle - 1];
  return sorted.length % 2 === 1 || low === undefined ? high : (low + high) / 2;
}

/** Minimum, median and maximum; undefined for no values. */
export function spread(values: readonly number[]): Spread | undefined {
  const mid = median(values);
  return mid === undefined
    ? undefined
    : { min: Math.min(...values), median: mid, max: Math.max(...values) };
}
