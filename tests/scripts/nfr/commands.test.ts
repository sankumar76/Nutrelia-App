import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { main } from "../../../scripts/nfr-lighthouse";
import { runConfig, runMask, runProbe, runRedact, runSummary } from "../../../scripts/nfr/commands";
import {
  allProbeRecords,
  probeRecord,
  run,
  startServer,
  tempDir,
  threeRuns,
  writeProbeFiles,
  writeReports,
} from "./support";

afterEach(() => {
  vi.restoreAllMocks();
});

const SYNTHETIC_ID = "abcabcabcabcabcabcabcabcabcabcab";
const VALUE = `${SYNTHETIC_ID}.abc123%2Bdef%3D`;

function header(): string {
  const file = join(tempDir(), "header.txt");
  writeFileSync(file, `Cookie: better-auth.session_token=${VALUE}\n`);
  return file;
}

/** Report and probe directories for a run that passes everything; `diary` and `probes` change it. */
function passingLayout(
  diary = threeRuns(() => run("/diary/2026-11-18", "/diary/2026-11-18")),
  probes = allProbeRecords(),
): { guest: string; signedIn: string; probes: string } {
  const root = tempDir();
  const layout = {
    guest: join(root, "guest"),
    signedIn: join(root, "signed-in"),
    probes: join(root, "probes"),
  };
  for (const dir of Object.values(layout)) mkdirSync(dir);
  writeReports(layout.guest, [
    ...threeRuns(() => run("/register", "/register")),
    ...threeRuns(() => run("/login", "/login")),
  ]);
  writeReports(layout.signedIn, diary);
  writeProbeFiles(layout.probes, probes);
  return layout;
}

function summaryArgs(
  layout: { guest: string; signedIn: string; probes: string },
  out?: string,
): string[] {
  return [layout.guest, layout.signedIn, layout.probes, ...(out === undefined ? [] : [out])];
}

describe("runSummary", () => {
  it("exits 0 when both passes and every probe pass", () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    expect(runSummary(summaryArgs(passingLayout()))).toBe(0);
  });
  it("exits 1 when a signed-in run ends on /login (the C51 guard)", () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const diary = threeRuns((i) =>
      run("/diary/2026-11-18", i === 0 ? "/login" : "/diary/2026-11-18"),
    );
    expect(runSummary(summaryArgs(passingLayout(diary)))).toBe(1);
  });
  it("exits 1 when the Diary probe answered a 307", () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const probes = allProbeRecords({ diary: probeRecord("diary", { status: 307 }) });
    expect(runSummary(summaryArgs(passingLayout(undefined, probes)))).toBe(1);
  });
  it("exits 1 when a probe record is missing", () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const probes = allProbeRecords({ "not-found": undefined });
    expect(runSummary(summaryArgs(passingLayout(undefined, probes)))).toBe(1);
  });
  it("exits 0 with a warning when a probe is over 200 ms", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const probes = allProbeRecords({ login: probeRecord("login", { medianMs: 250 }) });
    expect(runSummary(summaryArgs(passingLayout(undefined, probes)))).toBe(0);
    expect(log.mock.calls.flat().join("\n")).toContain("WARN probe login");
  });
  it("writes the tables, the session-read cost and the labelled estimate to the markdown file", () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const probes = allProbeRecords({
      diary: probeRecord("diary", { medianMs: 31 }),
      login: probeRecord("login", { medianMs: 9 }),
    });
    const out = join(tempDir(), "reports", "summary.md");
    runSummary(summaryArgs(passingLayout(undefined, probes), out));
    const markdown = readFileSync(out, "utf8");
    expect(markdown).toContain("Session-read cost (Diary probe minus `/login` probe): 22.0 ms");
    expect(markdown).toContain("Estimate; cannot fail on its own");
    expect(markdown).toContain("LCP min / median / max");
    expect(markdown).toContain("includes the emulated request latency");
  });
});

describe("runConfig", () => {
  it("writes the base config with the session as extraHeaders, in a file only the owner can read", () => {
    const dir = tempDir();
    const base = join(dir, "base.json");
    writeFileSync(base, JSON.stringify({ ci: { collect: { url: ["u"] } } }));
    const out = join(dir, "runtime.json");
    expect(runConfig([base, header(), out])).toBe(0);
    expect(readFileSync(out, "utf8")).toContain("extraHeaders");
  });
  it("names a missing argument", () => {
    expect(() => runConfig([])).toThrow(/Missing argument: base config/);
  });
});

describe("runMask", () => {
  it("prints only workflow commands, one per spelling", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    expect(runMask([header()])).toBe(0);
    const lines = log.mock.calls.map((call) => String(call[0]));
    expect(lines.every((line) => line.startsWith("::add-mask::"))).toBe(true);
  });
  it("masks the token part as well as the whole value", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    runMask([header()]);
    expect(log.mock.calls.map((call) => String(call[0]))).toContain(`::add-mask::${SYNTHETIC_ID}`);
  });
});

describe("runRedact", () => {
  it("exits 0 and leaves nothing behind", () => {
    const dir = tempDir();
    writeFileSync(join(dir, "r.json"), `{"x":"${VALUE}"}`);
    expect(runRedact([dir, header()])).toBe(0);
    expect(readFileSync(join(dir, "r.json"), "utf8")).not.toContain(SYNTHETIC_ID);
  });
});

describe("runProbe", () => {
  it("passes a guest probe and writes its record", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const origin = await startServer((_request, response) => {
      response.writeHead(200).end("ok");
    });
    const out = tempDir();
    expect(await runProbe(["login", origin, out])).toBe(0);
    expect(JSON.parse(readFileSync(join(out, "login.json"), "utf8"))).toMatchObject({
      name: "login",
      status: 200,
    });
  });
  it("fails a signed-in probe whose page answers 307", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const origin = await startServer((_request, response) => {
      response.writeHead(307, { location: "/login" }).end();
    });
    expect(await runProbe(["diary", origin, tempDir(), header()])).toBe(1);
  });
  it("refuses a header file for a guest probe", async () => {
    await expect(runProbe(["login", "http://127.0.0.1:1", tempDir(), header()])).rejects.toThrow(
      /does not take a header file/,
    );
  });
  it("requires a header file for a signed-in probe", async () => {
    await expect(runProbe(["diary", "http://127.0.0.1:1", tempDir()])).rejects.toThrow(
      /needs a header file/,
    );
  });
  it("refuses an unknown probe", async () => {
    await expect(runProbe(["nope", "http://127.0.0.1:1", tempDir()])).rejects.toThrow(
      /Unknown probe/,
    );
  });
  it("never prints the session value", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const origin = await startServer((_request, response) => {
      response.writeHead(200).end("ok");
    });
    await runProbe(["diary", origin, tempDir(), header()]);
    expect(log.mock.calls.flat().join("\n")).not.toContain(SYNTHETIC_ID);
  });
});

describe("main", () => {
  it("lists the known commands for an unknown one", async () => {
    await expect(main(["nope"])).rejects.toThrow(
      /Unknown command: nope \(config, mask, redact, probe, summary\)/,
    );
  });
  it("runs a command by name", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    expect(await main(["mask", header()])).toBe(0);
  });
});
