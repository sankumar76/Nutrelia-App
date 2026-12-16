import { existsSync, readdirSync, readFileSync } from "node:fs";
import { posix, join } from "node:path";
import { RUNTIME_PROOF_PATH, type Repository } from "./sentry-contract-core";

// Reads the repository from disk into the snapshot the Sentry contract tripwire checks
// (architecture section 8 "Sentry contract", T3 and T4). The exclusions are the contract's; each
// is a named constant so a test can show that a look-alike directory is still scanned (#101 F2).

const SOURCE_FILE = /\.(c|m)?(t|j)sx?$/;
const MODULES_DIRECTORY = "node_modules";
/**
 * Never entered, as exact top-level folder names: tools, build and report output, agent files.
 * A deeper folder with the same name is app code and is still read (architecture v1.0.20, PRF-01).
 */
const ROOT_EXCLUDED: ReadonlyArray<string> = [
  ".git",
  ".next",
  "coverage",
  ".claude",
  "claude-agent-team-kit",
  "out",
  "playwright-report",
  "test-results",
  ".lighthouseci",
  "lhci-reports",
  ".vercel",
];
/**
 * Left out of the T4 source scan, but their file names are still checked by T3. Co-located
 * `*.test.ts(x)` files are not here: they are scanned like app code (architecture v1.0.20, QLT-01).
 */
const NOT_APP_CODE: ReadonlyArray<string> = ["src/generated", "tests", "e2e"];

/** True unless `path` (relative to the root) is a directory the walk never enters. */
export function isEntered(path: string): boolean {
  return posix.basename(path) !== MODULES_DIRECTORY && !ROOT_EXCLUDED.includes(path);
}

/** True when `path` is source for the T4 scan: a script file outside the exclusions (any `.test.` name is read). */
export function isScannedSource(path: string): boolean {
  return (
    SOURCE_FILE.test(path) &&
    !NOT_APP_CODE.some((directory) => path === directory || path.startsWith(`${directory}/`))
  );
}

/** Every file below `directory` (relative, forward slashes), skipping the directories not entered. */
function walk(root: string, directory: string): string[] {
  return readdirSync(join(root, directory), { withFileTypes: true }).flatMap((entry) => {
    const path = directory === "" ? entry.name : `${directory}/${entry.name}`;
    if (!entry.isDirectory()) return [path];
    return isEntered(path) ? walk(root, path) : [];
  });
}

function readJsonFile(root: string, path: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(readFileSync(join(root, path), "utf8"));
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error(`${path}: expected a JSON object`);
  }
  return Object.fromEntries(Object.entries(parsed));
}

/** The repository at `root` as the tripwire sees it. */
export function readRepository(root: string): Repository {
  const paths = walk(root, "");
  return {
    manifest: readJsonFile(root, "package.json"),
    lock: existsSync(join(root, "package-lock.json"))
      ? readJsonFile(root, "package-lock.json")
      : undefined,
    files: paths
      .filter(isScannedSource)
      .map((path) => ({ path, source: readFileSync(join(root, path), "utf8") })),
    paths,
    runtimeProof: existsSync(join(root, RUNTIME_PROOF_PATH))
      ? readFileSync(join(root, RUNTIME_PROOF_PATH), "utf8")
      : undefined,
  };
}
