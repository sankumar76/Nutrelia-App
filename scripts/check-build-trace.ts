import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { TRACED_FILES } from "../src/config/traced-files.ts";

// Run after `next build` (CI quality job): every file in `TRACED_FILES` must be in the trace of the
// route that reads it, or the deployed function would start without it and fail closed on every
// sign-up (NUT-17 AC-3; architecture section 8). Reads the `.nft.json` file Next.js writes next to
// each route's server entry (inside its route group folders). Messages name routes and paths only.

export type TraceFile = { readonly version: number; readonly files: readonly string[] };

/** True for the shape Next.js writes: `{ "version": 1, "files": ["../x.js", ...] }`. */
export function isTraceFile(value: unknown): value is TraceFile {
  if (typeof value !== "object" || value === null) return false;
  const version: unknown = Reflect.get(value, "version");
  const files: unknown = Reflect.get(value, "files");
  return (
    typeof version === "number" && Array.isArray(files) && files.every((f) => typeof f === "string")
  );
}

/** Reads a trace file and checks its shape, so a changed Next.js format fails with a clear message. */
export function readTraceFile(path: string): TraceFile {
  const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!isTraceFile(parsed)) {
    throw new Error(`${path} is not a Next.js trace file (expected { version, files: string[] })`);
  }
  return parsed;
}

const TRACE_NAME = "page.js.nft.json";
const ROUTE_GROUP = /^\(.*\)$/;

/** The route a folder under `server/app` serves: route groups, `(auth)`, are not part of it. */
function routeOfFolder(folder: string): string {
  const segments = folder.split(sep).filter((part) => part !== "" && !ROUTE_GROUP.test(part));
  return `/${segments.join("/")}`;
}

/**
 * Finds `page.js.nft.json` of a route under `<build>/server/app`, whatever route group folders it
 * sits in (`/register` -> `.../app/(auth)/register/page.js.nft.json`). Undefined when there is none.
 */
export function findTraceFile(buildDir: string, route: string): string | undefined {
  const appDir = join(buildDir, "server", "app");
  if (!existsSync(appDir)) return undefined;
  const pending = [appDir];
  for (let folder = pending.pop(); folder !== undefined; folder = pending.pop()) {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) pending.push(path);
      else if (entry.name === TRACE_NAME && routeOfFolder(relative(appDir, folder)) === route) {
        return path;
      }
    }
  }
  return undefined;
}

/** True when some entry of the trace, resolved against the trace file's folder, is `target`. */
export function traceIncludes(trace: TraceFile, traceFolder: string, target: string): boolean {
  const wanted = resolve(target);
  return trace.files.some((entry) => resolve(traceFolder, entry) === wanted);
}

/** Folders and files that must never ship in a function: a sign that the whole project was traced. */
const NEVER_SHIPPED = /^(docs|\.claude|\.git|\.env[^/\\]*|CLAUDE\.md)([/\\]|$)/;

/** Entries of the trace that resolve to a path under the project root that must not ship. */
export function strayEntries(trace: TraceFile, traceFolder: string, root: string): string[] {
  return trace.files.filter((entry) =>
    NEVER_SHIPPED.test(relative(resolve(root), resolve(traceFolder, entry))),
  );
}

/** Returns one message per problem; an empty list means every route ships its files. */
export function checkTraces(
  root: string,
  traced: Readonly<Record<string, readonly string[]>> = TRACED_FILES,
): string[] {
  const problems: string[] = [];
  for (const [route, files] of Object.entries(traced)) {
    const nft = findTraceFile(join(root, ".next"), route);
    if (nft === undefined) {
      problems.push(`${route}: no trace file under .next/server/app (was \`next build\` run?)`);
      continue;
    }
    const trace = readTraceFile(nft);
    const stray = strayEntries(trace, dirname(nft), root);
    if (stray.length > 0) {
      problems.push(
        `${route}: the trace holds ${String(stray.length)} project files that must not ship (the whole project was traced)`,
      );
    }
    for (const file of files) {
      if (!traceIncludes(trace, dirname(nft), join(root, file))) {
        problems.push(`${route}: ${file} is not in the build trace`);
      }
    }
  }
  return problems;
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const problems = checkTraces(process.cwd());
  if (problems.length > 0) {
    for (const problem of problems) console.error(`check-build-trace: ${problem}`);
    process.exit(1);
  }
  console.log("check-build-trace: every traced file ships with its route.");
}
