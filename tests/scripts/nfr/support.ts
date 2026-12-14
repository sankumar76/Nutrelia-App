import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll } from "vitest";
import { PROBE_NAMES, type ProbeName } from "../../../scripts/nfr/budgets";
import type { ProbeRecord } from "../../../scripts/nfr/probes";
import type { RunMetrics } from "../../../scripts/nfr/runs";

// Shared fixtures of the nfr-lighthouse tests. Synthetic values only.

const directories: string[] = [];
const servers: Server[] = [];

afterAll(async () => {
  for (const directory of directories) rmSync(directory, { recursive: true, force: true });
  await Promise.all(
    servers.map(
      (server) =>
        new Promise<void>((done) => {
          server.close(() => {
            done();
          });
        }),
    ),
  );
});

/** A fresh temporary directory, removed after the test file. */
export function tempDir(): string {
  const directory = mkdtempSync(join(tmpdir(), "nutrelia-nfr-"));
  directories.push(directory);
  return directory;
}

/** A well-behaved Lighthouse run of `requested` that ended on `finalPath`; `over` changes fields. */
export function run(
  requested: string,
  finalPath: string,
  over: Partial<RunMetrics> = {},
): RunMetrics {
  return {
    requestedPath: requested,
    finalPath,
    lcp: 1350,
    cls: 0,
    serverResponse: 563,
    runtimeError: undefined,
    throttlingMethod: "devtools",
    requestLatencyMs: 562.5,
    ...over,
  };
}

/** Three runs, as `RUNS_PER_URL` asks for; `make` gets the run index. */
export function threeRuns(make: (index: number) => RunMetrics): RunMetrics[] {
  return [0, 1, 2].map(make);
}

/** The Lighthouse report JSON that `readRun` reads, for writing into a report directory. */
export function reportJson(run_: RunMetrics, origin = "http://localhost:3100"): string {
  return JSON.stringify({
    requestedUrl: `${origin}${run_.requestedPath}`,
    finalDisplayedUrl: `${origin}${run_.finalPath}`,
    audits: {
      "largest-contentful-paint": { numericValue: run_.lcp },
      "cumulative-layout-shift": { numericValue: run_.cls },
      "server-response-time": { numericValue: run_.serverResponse },
    },
    configSettings: {
      throttlingMethod: run_.throttlingMethod,
      throttling: { requestLatencyMs: run_.requestLatencyMs },
    },
  });
}

/** Writes each run as a report file in `dir`. */
export function writeReports(dir: string, runs: readonly RunMetrics[]): void {
  runs.forEach((run_, index) => {
    writeFileSync(join(dir, `report-${String(index)}.json`), reportJson(run_));
  });
}

/** A passing probe record; `over` changes fields. */
export function probeRecord(name: ProbeName, over: Partial<ProbeRecord> = {}): ProbeRecord {
  const status = name === "not-found" ? 404 : name === "entry" ? 307 : 200;
  return {
    name,
    status,
    location: name === "entry" ? "/diary/2026-12-14" : "",
    medianMs: 10,
    error: undefined,
    ...over,
  };
}

/** A passing record for every probe; `over` replaces named records. */
export function allProbeRecords(
  over: Partial<Record<ProbeName, ProbeRecord | undefined>> = {},
): Record<ProbeName, ProbeRecord | undefined> {
  return {
    register: probeRecord("register"),
    login: probeRecord("login"),
    "not-found": probeRecord("not-found"),
    diary: probeRecord("diary"),
    entry: probeRecord("entry"),
    ...over,
  };
}

/** Writes every probe record to `dir` as `<name>.json`. */
export function writeProbeFiles(
  dir: string,
  records: Record<ProbeName, ProbeRecord | undefined>,
): void {
  for (const name of PROBE_NAMES) {
    const record = records[name];
    if (record !== undefined) writeFileSync(join(dir, `${name}.json`), JSON.stringify(record));
  }
}

/** A local HTTP server on a free port; closed after the test file. Returns its origin. */
export async function startServer(
  handler: (request: IncomingMessage, response: ServerResponse) => void,
): Promise<string> {
  const server = createServer(handler);
  servers.push(server);
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  const address = server.address();
  if (address === null || typeof address === "string")
    throw new Error("The test server has no port.");
  return `http://127.0.0.1:${String(address.port)}`;
}
