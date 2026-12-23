import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { asArray, asRecord, asString, readText, readYaml } from "../support/files";

// NUT-246 (C109, D-070 (3)): the e2e job's Playwright setup is time-bounded, retried once and served
// from a system-package cache (architecture section 9.2 "Setup-step bound", rules 1 to 7, v1.0.33).
// The first half reads the shape of `.github/workflows/ci.yml` (AC-1, AC-2). The second half runs
// the two step scripts under bash with stub `sudo`, `npx`, `find` and `pkill`, to prove the miss,
// hit and retry paths that CI then confirms with real runs (AC-3 to AC-5). Nothing here touches the
// network, the real package cache or the real apt state.

const WORKFLOW = ".github/workflows/ci.yml";
const workflow = readYaml(WORKFLOW);
const workflowText = readText(WORKFLOW);
const e2e = asRecord(asRecord(workflow["jobs"])["e2e"]);
const steps = asArray(e2e["steps"]).map(asRecord);

const RESOLVE = "Resolve Playwright version";
const BROWSER_CACHE = "Cache Playwright browsers";
const DEBS_CACHE = "Cache Playwright system packages";
const PACKAGES = "Install Playwright system packages";
const BROWSER = "Install Playwright browser";
const TEST_COMMAND = 'npm run test:e2e -- --shard="$E2E_SHARD"';
/** The `actions/cache` reference already pinned by the browser cache (AC-1: no new action). */
const PINNED_CACHE = "actions/cache@55cc8345863c7cc4c66a329aec7e433d2d1c52a9";
const DEBS_KEY =
  "playwright-debs-${{ runner.os }}-${{ runner.arch }}-${{ steps.playwright.outputs.version }}-${{ matrix.browser }}-${{ steps.playwright.outputs.dpkg-state }}";
const SECTION_POINTER = 'architecture 9.2 "Setup-step bound"';

function stepNamed(name: string): Record<string, unknown> {
  const found = steps.filter((step) => step["name"] === name);
  expect(found, name).toHaveLength(1);
  return asRecord(found[0]);
}

function scriptOf(name: string): string {
  return asString(stepNamed(name)["run"]);
}

function indexOfStep(name: string): number {
  return steps.findIndex((step) => step["name"] === name);
}

function count(text: string, needle: string): number {
  return text.split(needle).length - 1;
}

const packagesScript = scriptOf(PACKAGES);
const browserScript = scriptOf(BROWSER);

describe("AC-1 the diff keeps the e2e job's frame and adds only the bounded setup (NUT-246)", () => {
  it("keeps the 20 minute job timeout, fail-fast off and the job env", () => {
    expect(e2e["timeout-minutes"]).toBe(20);
    expect(asRecord(e2e["strategy"])["fail-fast"]).toBe(false);
    expect(asRecord(e2e["env"])).toEqual({
      E2E_ALL_BROWSERS: "${{ github.event_name == 'push' && 'true' || 'false' }}",
      E2E_BROWSER: "${{ matrix.browser }}",
      E2E_SHARD: "${{ matrix.shard }}/${{ matrix.shards }}",
    });
  });

  it("keeps the Postgres service, the browser cache (key and path), the test step and the artifact step", () => {
    const postgres = asRecord(asRecord(e2e["services"])["postgres"]);
    expect(asString(postgres["image"])).toMatch(/^postgres:17@sha256:[0-9a-f]{64}$/);
    const browserCache = asRecord(stepNamed(BROWSER_CACHE)["with"]);
    expect(browserCache["path"]).toBe("~/.cache/ms-playwright");
    expect(browserCache["key"]).toBe(
      "playwright-${{ runner.os }}-${{ steps.playwright.outputs.version }}-${{ matrix.browser }}",
    );
    expect(steps.some((step) => step["run"] === TEST_COMMAND)).toBe(true);
    const upload = steps.filter((step) =>
      String(step["uses"]).startsWith("actions/upload-artifact@"),
    );
    expect(upload).toHaveLength(1);
    expect(upload[0]?.["if"]).toBe("failure()");
  });

  it("gives both setup steps a limit of 5 minutes", () => {
    expect(stepNamed(PACKAGES)["timeout-minutes"]).toBe(5);
    expect(stepNamed(BROWSER)["timeout-minutes"]).toBe(5);
  });

  it("has no container and no restore-keys", () => {
    expect(e2e).not.toHaveProperty("container");
    expect(workflowText).not.toMatch(/^\s*container:/m);
    expect(workflowText).not.toContain("restore-keys");
  });

  it("adds only a second actions/cache, at the SHA the browser cache already pins", () => {
    const uses = steps.flatMap((step) => (typeof step["uses"] === "string" ? [step["uses"]] : []));
    expect(uses.filter((reference) => reference.startsWith("actions/cache@"))).toEqual([
      PINNED_CACHE,
      PINNED_CACHE,
    ]);
    expect(uses.map((reference) => reference.split("@")[0]).sort()).toEqual([
      "actions/cache",
      "actions/cache",
      "actions/checkout",
      "actions/setup-node",
      "actions/upload-artifact",
    ]);
  });

  it("keeps the least-privilege token and the triggers (no pull_request_target)", () => {
    expect(workflow["permissions"]).toEqual({ contents: "read" });
    expect(Object.keys(asRecord(workflow["on"])).sort()).toEqual(["pull_request", "push"]);
    expect(workflowText).not.toContain("pull_request_target");
  });
});

describe("AC-2 the package cache is keyed by dpkg state, with no shard (rule 4)", () => {
  it("uses the exact key, which holds no shard", () => {
    const cache = stepNamed(DEBS_CACHE);
    expect(cache["id"]).toBe("playwright-debs");
    expect(cache["uses"]).toBe(PINNED_CACHE);
    expect(asRecord(cache["with"])["key"]).toBe(DEBS_KEY);
    expect(asRecord(cache["with"])["path"]).toBe("~/.cache/playwright-debs");
    expect(DEBS_KEY).not.toContain("shard");
  });

  it("computes the dpkg state in the resolve step, before any install", () => {
    const script = scriptOf(RESOLVE);
    expect(script).toContain(
      "dpkg-query -W -f='${Package}=${Version}\\n' | sha256sum | cut -c1-16",
    );
    expect(script).toContain('echo "dpkg-state=$dpkg_state" >> "$GITHUB_OUTPUT"');
    expect(indexOfStep(RESOLVE)).toBeLessThan(indexOfStep(DEBS_CACHE));
    expect(indexOfStep(RESOLVE)).toBeLessThan(indexOfStep(PACKAGES));
  });

  it("orders the steps: resolve, caches, system packages, browser, then the tests", () => {
    const order = [RESOLVE, BROWSER_CACHE, DEBS_CACHE, PACKAGES, BROWSER].map(indexOfStep);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order.every((position) => position >= 0)).toBe(true);
    expect(order[order.length - 1]).toBeLessThan(steps.findIndex((s) => s["run"] === TEST_COMMAND));
  });
});

describe("AC-2 the attempt bounds and the single archive delete (rules 3 and 4)", () => {
  it("bounds attempt 1 at 130 s and gives attempt 2 the rest of one 260 s budget", () => {
    for (const script of [packagesScript, browserScript]) {
      const start = script.indexOf("SECONDS=0");
      const first = script.indexOf("timeout --kill-after=10s 130s");
      expect(start, "the budget starts at 0").toBeGreaterThan(-1);
      expect(first, "attempt 1").toBeGreaterThan(start);
      expect(count(script, "SECONDS=0")).toBe(1);
      expect(count(script, "timeout --kill-after=10s 130s")).toBe(1);
      const limit = script.indexOf("limit=$((260 - SECONDS))");
      const second = script.indexOf('timeout --kill-after=10s "${limit}s"');
      expect(limit, "attempt 2 limit").toBeGreaterThan(first);
      expect(second, "attempt 2").toBeGreaterThan(limit);
      expect(count(script, "timeout --kill-after=10s")).toBe(2);
      // Under 30 s left, attempt 2 does not start and the step fails.
      expect(script).toContain('[ "$limit" -lt 30 ]');
    }
  });

  it("deletes /var/cache/apt/archives/*.deb once, before the first attempt, never in the retry", () => {
    expect(count(packagesScript, "/var/cache/apt/archives/*.deb")).toBe(1);
    const deleteAt = packagesScript.indexOf("sudo rm -f /var/cache/apt/archives/*.deb");
    const first = packagesScript.indexOf("timeout --kill-after=10s 130s");
    const retry = packagesScript.indexOf('if [ "$rc" -ne 0 ]');
    expect(deleteAt).toBeGreaterThan(-1);
    expect(deleteAt).toBeLessThan(first);
    expect(first).toBeLessThan(retry);
    expect(packagesScript.slice(retry)).not.toMatch(/\brm\b/);
    expect(packagesScript).toContain('APT::Keep-Downloaded-Packages "true";');
    expect(packagesScript).toContain("/etc/apt/apt.conf.d/");
  });

  it("clears leftover apt-get and dpkg processes and repairs dpkg before attempt 2", () => {
    const retry = packagesScript.indexOf('if [ "$rc" -ne 0 ]');
    const second = packagesScript.indexOf('timeout --kill-after=10s "${limit}s"');
    const cleanup = packagesScript.slice(retry, second);
    expect(cleanup).toContain("pkill -TERM -x 'apt-get|dpkg'");
    expect(cleanup).toContain("dpkg --configure -a");
  });

  it("copies the downloaded packages after a network install and writes the marker last", () => {
    const copy = packagesScript.indexOf("-exec cp -t");
    const marker = packagesScript.indexOf('touch "$debs/.complete"');
    expect(copy).toBeGreaterThan(-1);
    expect(marker).toBeGreaterThan(copy);
    expect(packagesScript.indexOf("sudo dpkg -i")).toBeLessThan(copy);
  });

  it("installs the browser only on a browser cache miss, without --with-deps", () => {
    expect(stepNamed(BROWSER)["if"]).toBe("steps.playwright-cache.outputs.cache-hit != 'true'");
    expect(browserScript).toContain('npx playwright install "$E2E_BROWSER"');
    expect(count(browserScript, 'npx playwright install "$E2E_BROWSER"')).toBe(2);
    expect(JSON.stringify(e2e)).not.toContain("--with-deps");
    expect(packagesScript).toContain('npx playwright install-deps "$E2E_BROWSER"');
    expect(stepNamed(PACKAGES)).not.toHaveProperty("if");
  });
});

describe("AC-2 one log line per attempt, and the comments point to the architecture (rules 5, 7)", () => {
  it("writes step, path, attempt, limit, seconds and result", () => {
    expect(packagesScript).toContain(
      "playwright-setup step=packages path=$1 attempt=$2 limit=$3 seconds=$4 result=",
    );
    expect(browserScript).toContain(
      "playwright-setup step=browser path=network attempt=$1 limit=$2 seconds=$3 result=",
    );
  });

  it("keeps the words apt-get update, Get: and Fetched out of the step text, which the log echoes (AC-4)", () => {
    for (const script of [packagesScript, browserScript]) {
      expect(script).not.toMatch(/apt-get update|Get:|Fetched/);
    }
  });

  it.each([PACKAGES, BROWSER])("has a comment on %s that names architecture 9.2", (name) => {
    const at = workflowText.indexOf(`- name: ${name}`);
    expect(at).toBeGreaterThan(-1);
    const before = workflowText.slice(Math.max(0, at - 900), at);
    const comment = before
      .split(/\r?\n/)
      .filter((line) => line.trim().startsWith("#"))
      .join(" ")
      .replace(/\s+#\s*/g, " ")
      .replace(/\s+/g, " ");
    expect(comment).toContain(SECTION_POINTER);
  });
});

// ---- Behaviour under stubs (AC-3 miss, AC-4 hit, AC-5 retry) -----------------------------------

const scratch: string[] = [];
afterAll(() => {
  for (const directory of scratch) rmSync(directory, { recursive: true, force: true });
});

function posix(path: string): string {
  return path.replaceAll("\\", "/");
}

const STUBS: Readonly<Record<string, string>> = {
  // Records every call, runs nothing. `dpkg -i` and `pkill` have scripted answers.
  sudo: [
    "#!/bin/bash",
    'echo "sudo $*" >> "$STUB_LOG"',
    'case "$1" in',
    '  dpkg) if [ "$2" = "-i" ]; then exit "${DPKG_INSTALL_EXIT:-0}"; fi; exit 0 ;;',
    "  tee) cat > /dev/null; exit 0 ;;",
    "  pkill) exit 1 ;;",
    "  *) exit 0 ;;",
    "esac",
  ].join("\n"),
  // Exit codes come from NPX_EXITS, one per call (a missing entry means success).
  npx: [
    "#!/bin/bash",
    'echo "npx $*" >> "$STUB_LOG"',
    'n=$(cat "$STUB_DIR/npx.count" 2>/dev/null || echo 0)',
    'echo $((n + 1)) > "$STUB_DIR/npx.count"',
    "codes=($NPX_EXITS)",
    'exit "${codes[$n]:-0}"',
  ].join("\n"),
  // The copy of the downloaded packages: puts one file in the destination after `-t`.
  find: [
    "#!/bin/bash",
    'echo "find $*" >> "$STUB_LOG"',
    'dest=""',
    'while [ $# -gt 0 ]; do if [ "$1" = "-t" ]; then dest="$2"; fi; shift; done',
    'echo downloaded > "$dest/downloaded.deb"',
  ].join("\n"),
};

interface StepRun {
  readonly status: number | null;
  readonly stdout: string;
  readonly calls: readonly string[];
  readonly debs: string;
}

interface Scenario {
  readonly cacheHit?: boolean;
  readonly marker?: boolean;
  readonly cachedDebs?: boolean;
  readonly npxExits?: readonly number[];
  readonly dpkgInstallExit?: number;
}

/** Runs one step script the way the runner does (`bash -e`), with the stubs first on PATH. */
function runStep(script: string, scenario: Scenario): StepRun {
  const home = posix(mkdtempSync(join(tmpdir(), "nutrelia-setup-")));
  scratch.push(home);
  const bin = `${home}/bin`;
  const debs = `${home}/.cache/playwright-debs`;
  mkdirSync(bin, { recursive: true });
  mkdirSync(debs, { recursive: true });
  for (const [name, body] of Object.entries(STUBS)) {
    writeFileSync(`${bin}/${name}`, `${body}\n`, { mode: 0o755 });
  }
  if (scenario.marker === true) writeFileSync(`${debs}/.complete`, "");
  if (scenario.cachedDebs === true) writeFileSync(`${debs}/cached.deb`, "cached");
  writeFileSync(`${home}/step.sh`, script);
  const result = spawnSync("bash", ["-e", `${home}/step.sh`], {
    encoding: "utf8",
    timeout: 60_000,
    env: {
      ...process.env,
      PATH: `${bin}${delimiter}${process.env["PATH"] ?? ""}`,
      HOME: home,
      E2E_BROWSER: "chromium",
      CACHE_HIT: scenario.cacheHit === true ? "true" : "false",
      STUB_LOG: `${home}/calls.log`,
      STUB_DIR: home,
      NPX_EXITS: (scenario.npxExits ?? []).join(" "),
      DPKG_INSTALL_EXIT: String(scenario.dpkgInstallExit ?? 0),
    },
  });
  const log = existsSync(`${home}/calls.log`) ? readFileSync(`${home}/calls.log`, "utf8") : "";
  return {
    status: result.status,
    stdout: result.stdout,
    calls: log.split(/\r?\n/).filter((line) => line !== ""),
    debs,
  };
}

interface SetupLine {
  readonly step: string;
  readonly path: string;
  readonly attempt: number;
  readonly limit: number;
  readonly result: string;
}

function setupLines(stdout: string): SetupLine[] {
  return stdout
    .split(/\r?\n/)
    .filter((line) => line.startsWith("playwright-setup "))
    .map((line) => {
      const fields = new Map(
        line
          .slice("playwright-setup ".length)
          .split(" ")
          .map((pair): [string, string] => {
            const [key = "", value = ""] = pair.split("=");
            return [key, value];
          }),
      );
      return {
        step: fields.get("step") ?? "",
        path: fields.get("path") ?? "",
        attempt: Number(fields.get("attempt")),
        limit: Number(fields.get("limit")),
        result: fields.get("result") ?? "",
      };
    });
}

const ARCHIVE_DELETE = "sudo rm -f /var/cache/apt/archives/*.deb";

describe("AC-3 the miss path, under stubs: network install, then the cache is filled", () => {
  it("installs from the network on attempt 1 and logs it", () => {
    const run = runStep(packagesScript, {});
    expect(run.status).toBe(0);
    expect(setupLines(run.stdout)).toEqual([
      { step: "packages", path: "network", attempt: 1, limit: 130, result: "ok" },
    ]);
    expect(run.calls).toContain("npx playwright install-deps chromium");
  });

  it("deletes the archive once, then copies the packages and writes the marker last", () => {
    const run = runStep(packagesScript, {});
    expect(run.calls.filter((call) => call === ARCHIVE_DELETE)).toHaveLength(1);
    expect(run.calls.findIndex((call) => call === ARCHIVE_DELETE)).toBeLessThan(
      run.calls.findIndex((call) => call.startsWith("npx ")),
    );
    expect(readFileSync(`${run.debs}/downloaded.deb`, "utf8")).toContain("downloaded");
    expect(existsSync(`${run.debs}/.complete`)).toBe(true);
  });

  it("takes the network path for a cache hit that has no marker (a half-saved cache)", () => {
    const halfSaved = runStep(packagesScript, { cacheHit: true, cachedDebs: true });
    expect(halfSaved.status).toBe(0);
    expect(setupLines(halfSaved.stdout)[0]).toMatchObject({ path: "network", attempt: 1 });
    expect(halfSaved.calls.some((call) => call.startsWith("sudo dpkg -i"))).toBe(false);
  });
});

describe("AC-4 the hit path, under stubs: dpkg -i from the cache, no network", () => {
  it("installs the cached packages on attempt 1 and does nothing else", () => {
    const run = runStep(packagesScript, { cacheHit: true, marker: true, cachedDebs: true });
    expect(run.status).toBe(0);
    expect(setupLines(run.stdout)).toEqual([
      { step: "packages", path: "cache", attempt: 1, limit: 130, result: "ok" },
    ]);
    expect(run.calls.filter((call) => call.startsWith("sudo dpkg -i"))).toHaveLength(1);
    expect(run.calls.some((call) => call.startsWith("npx "))).toBe(false);
    expect(run.calls.some((call) => call.startsWith("find "))).toBe(false);
    expect(run.stdout).not.toMatch(/apt-get update|Get:|Fetched/);
  });

  it("does nothing, and says so, when the cache holds the marker alone", () => {
    const run = runStep(packagesScript, { cacheHit: true, marker: true });
    expect(run.status).toBe(0);
    expect(setupLines(run.stdout)).toEqual([
      { step: "packages", path: "cache", attempt: 1, limit: 130, result: "ok" },
    ]);
    expect(run.calls.some((call) => call.startsWith("sudo dpkg -i"))).toBe(false);
    expect(run.calls.some((call) => call.startsWith("npx "))).toBe(false);
  });
});

describe("AC-5 the retry path, under stubs: attempt 2 takes the rest of the budget", () => {
  it("retries a failed network attempt with a limit above 130 and no second delete", () => {
    const run = runStep(packagesScript, { npxExits: [1, 0] });
    expect(run.status).toBe(0);
    const lines = setupLines(run.stdout);
    expect(lines.map((line) => [line.attempt, line.result])).toEqual([
      [1, "fail"],
      [2, "ok"],
    ]);
    expect(lines[0]?.limit).toBe(130);
    expect(lines[1]?.limit).toBeGreaterThan(130);
    expect(lines[1]?.limit).toBeLessThanOrEqual(260);
    expect(run.calls.filter((call) => call === ARCHIVE_DELETE)).toHaveLength(1);
    expect(run.calls.filter((call) => call.startsWith("npx "))).toHaveLength(2);
    expect(run.calls).toContain("sudo dpkg --configure -a");
    expect(existsSync(`${run.debs}/.complete`)).toBe(true);
  });

  it("sends a failed hit to the network path as attempt 2, and fills the cache", () => {
    const run = runStep(packagesScript, {
      cacheHit: true,
      marker: true,
      cachedDebs: true,
      dpkgInstallExit: 1,
    });
    expect(run.status).toBe(0);
    const lines = setupLines(run.stdout);
    expect(lines.map((line) => [line.path, line.attempt, line.result])).toEqual([
      ["cache", 1, "fail"],
      ["network", 2, "ok"],
    ]);
    expect(lines[1]?.limit).toBeGreaterThan(130);
    expect(run.calls.filter((call) => call === ARCHIVE_DELETE)).toHaveLength(1);
    expect(run.calls.findIndex((call) => call === ARCHIVE_DELETE)).toBeLessThan(
      run.calls.findIndex((call) => call.startsWith("sudo dpkg -i")),
    );
  });

  it("fails the step, with an error line and no cache, when both attempts fail", () => {
    const run = runStep(packagesScript, { npxExits: [1, 1] });
    expect(run.status).toBe(1);
    expect(setupLines(run.stdout).map((line) => line.result)).toEqual(["fail", "fail"]);
    expect(run.stdout).toContain("::error::");
    expect(existsSync(`${run.debs}/.complete`)).toBe(false);
  });
});

describe("AC-3 and AC-5 the browser step, under stubs", () => {
  it("installs on attempt 1 without --with-deps", () => {
    const run = runStep(browserScript, {});
    expect(run.status).toBe(0);
    expect(setupLines(run.stdout)).toEqual([
      { step: "browser", path: "network", attempt: 1, limit: 130, result: "ok" },
    ]);
    expect(run.calls).toEqual(["npx playwright install chromium"]);
  });

  it("retries once with a limit above 130, then fails when both attempts fail", () => {
    const retried = runStep(browserScript, { npxExits: [1, 0] });
    expect(retried.status).toBe(0);
    const lines = setupLines(retried.stdout);
    expect(lines.map((line) => line.result)).toEqual(["fail", "ok"]);
    expect(lines[1]?.limit).toBeGreaterThan(130);
    const failed = runStep(browserScript, { npxExits: [1, 1] });
    expect(failed.status).toBe(1);
    expect(failed.stdout).toContain("::error::");
  });
});
