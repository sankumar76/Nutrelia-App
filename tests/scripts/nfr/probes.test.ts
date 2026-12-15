import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  judgeProbe,
  judgeProbes,
  measure,
  readProbeRecord,
  readProbeRecords,
  recordPath,
  sessionReadCostMs,
  writeProbeRecord,
} from "../../../scripts/nfr/probes";
import { allProbeRecords, probeRecord, startServer, tempDir, writeProbeFiles } from "./support";

describe("judgeProbe: status", () => {
  it("passes the expected status", () => {
    expect(judgeProbe("diary", probeRecord("diary"))).toEqual({ failures: [], warnings: [] });
  });
  it("fails a 307 from the Diary: the session did not reach it", () => {
    const verdict = judgeProbe("diary", probeRecord("diary", { status: 307 }));
    expect(verdict.failures).toEqual([expect.stringContaining("answered 307, expected 200")]);
  });
  it("fails a 200 from the unknown URL", () => {
    const verdict = judgeProbe("not-found", probeRecord("not-found", { status: 200 }));
    expect(verdict.failures).toEqual([expect.stringContaining("expected 404")]);
  });
  it("fails a 500 from /register", () => {
    expect(judgeProbe("register", probeRecord("register", { status: 500 })).failures).toHaveLength(
      1,
    );
  });
});

describe("judgeProbe: the entry point", () => {
  it("passes a 307 to a dated Diary", () => {
    expect(judgeProbe("entry", probeRecord("entry")).failures).toEqual([]);
  });
  it("fails a 307 to /login", () => {
    const verdict = judgeProbe("entry", probeRecord("entry", { location: "/login" }));
    expect(verdict.failures).toEqual([expect.stringContaining("not /login")]);
  });
  it("fails a 307 to a bare /diary", () => {
    expect(judgeProbe("entry", probeRecord("entry", { location: "/diary" })).failures).toHaveLength(
      1,
    );
  });
  it("fails a hop over 600 ms", () => {
    const verdict = judgeProbe("entry", probeRecord("entry", { medianMs: 601 }));
    expect(verdict.failures).toEqual([expect.stringContaining("is over 600 ms")]);
  });
});

describe("judgeProbe: timing", () => {
  it("passes a median of exactly 600 ms, with a warning", () => {
    const verdict = judgeProbe("login", probeRecord("login", { medianMs: 600 }));
    expect(verdict.failures).toEqual([]);
    expect(verdict.warnings).toHaveLength(1);
  });
  it("fails a median of 601 ms", () => {
    expect(judgeProbe("login", probeRecord("login", { medianMs: 601 })).failures).toHaveLength(1);
  });
  it("does not warn at exactly 200 ms", () => {
    expect(judgeProbe("login", probeRecord("login", { medianMs: 200 })).warnings).toEqual([]);
  });
  it("warns above 200 ms and does not fail", () => {
    const verdict = judgeProbe("login", probeRecord("login", { medianMs: 201 }));
    expect(verdict.warnings).toEqual([expect.stringContaining("over the 200 ms warning")]);
    expect(verdict.failures).toEqual([]);
  });
  it("fails a probe that timed out", () => {
    const record = probeRecord("diary", {
      status: undefined,
      medianMs: undefined,
      error: "request TimeoutError",
    });
    expect(judgeProbe("diary", record).failures).toEqual([expect.stringContaining("TimeoutError")]);
  });
  it("fails a probe with no result", () => {
    expect(judgeProbe("diary", undefined).failures).toEqual([expect.stringContaining("no result")]);
  });
});

describe("judgeProbes", () => {
  it("passes when every probe passes", () => {
    expect(judgeProbes(allProbeRecords())).toEqual({ failures: [], warnings: [] });
  });
  it("fails when one probe is missing", () => {
    const verdict = judgeProbes(allProbeRecords({ diary: undefined }));
    expect(verdict.failures).toEqual(["probe diary: no result"]);
  });
  it("collects the warnings of every probe", () => {
    const records = allProbeRecords({
      login: probeRecord("login", { medianMs: 250 }),
      diary: probeRecord("diary", { medianMs: 300 }),
    });
    expect(judgeProbes(records).warnings).toHaveLength(2);
  });
});

describe("sessionReadCostMs", () => {
  it("is the Diary probe minus the /login probe", () => {
    const records = allProbeRecords({
      diary: probeRecord("diary", { medianMs: 31 }),
      login: probeRecord("login", { medianMs: 9 }),
    });
    expect(sessionReadCostMs(records)).toBe(22);
  });
  it("is undefined when the Diary was not timed", () => {
    expect(sessionReadCostMs(allProbeRecords({ diary: undefined }))).toBeUndefined();
  });
});

describe("probe records on disk", () => {
  it("round-trips a record", () => {
    const dir = tempDir();
    writeProbeRecord(dir, probeRecord("login"));
    expect(readProbeRecord(dir, "login")).toEqual(probeRecord("login"));
  });
  it("reads no record from a missing file", () => {
    expect(readProbeRecord(tempDir(), "login")).toBeUndefined();
  });
  it("ignores a record that carries another probe's name", () => {
    const dir = tempDir();
    writeFileSync(recordPath(dir, "login"), JSON.stringify(probeRecord("register")));
    expect(readProbeRecord(dir, "login")).toBeUndefined();
  });
  it("reads every record of a directory", () => {
    const dir = tempDir();
    writeProbeFiles(dir, allProbeRecords());
    expect(readProbeRecords(dir).entry).toEqual(probeRecord("entry"));
  });
});

describe("measure (a local server)", () => {
  it("records the status and a median of timed requests", async () => {
    const origin = await startServer((_request, response) => {
      response.writeHead(200).end("ok");
    });
    const record = await measure("login", origin, undefined);
    expect(record.status).toBe(200);
    expect(record.medianMs).toBeGreaterThanOrEqual(0);
    expect(record.error).toBeUndefined();
  });
  it("sends the session cookie for a signed-in probe", async () => {
    const seen: (string | undefined)[] = [];
    const origin = await startServer((request, response) => {
      seen.push(request.headers.cookie);
      response.writeHead(200).end("ok");
    });
    await measure("diary", origin, { name: "better-auth.session_token", value: "synthetic" });
    expect(new Set(seen)).toEqual(new Set(["better-auth.session_token=synthetic"]));
  });
  it("sends no cookie when there is no session", async () => {
    const seen: (string | undefined)[] = [];
    const origin = await startServer((request, response) => {
      seen.push(request.headers.cookie);
      response.writeHead(200).end("ok");
    });
    await measure("register", origin, undefined);
    expect(new Set(seen)).toEqual(new Set([undefined]));
  });
  it("does not follow a redirect and records its Location path", async () => {
    const origin = await startServer((_request, response) => {
      response.writeHead(307, { location: "/diary/2026-12-14" }).end();
    });
    const record = await measure("entry", origin, { name: "n", value: "v" });
    expect([record.status, record.location]).toEqual([307, "/diary/2026-12-14"]);
  });
  it("fails a request that does not answer within the timeout", async () => {
    const origin = await startServer(() => {
      // Never answers.
    });
    const record = await measure("login", origin, undefined, 100);
    expect(record.error).toBe("request TimeoutError");
    expect(judgeProbe("login", record).failures).toHaveLength(1);
  });
  it("fails a request that cannot connect", async () => {
    const record = await measure("login", "http://127.0.0.1:1", undefined, 1000);
    expect(record.error).toBeDefined();
  });
});

describe("recordPath", () => {
  it("names the file after the probe", () => {
    expect(recordPath("out", "not-found")).toBe(join("out", "not-found.json"));
  });
});
