import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { EnvValidationError, parseEnv, type EnvSource } from "../src/server/config/env-schema.ts";

// Vercel runs this through the `vercel-build` npm script (architecture section 9.2). Order:
//   (a) guards on VERCEL_ENV, VERCEL and VERCEL_TARGET_ENV, (b) environment check,
//   (c) migrate, seed, build.
// Nothing touches the database before (a) and (b) pass. Messages name variables, never values.
// The Prisma client is generated at install (`postinstall`, rule 3), not here.

export type BuildDecision =
  { readonly run: true } | { readonly run: false; readonly reason: string };

function normalise(value: string | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

function refuse(reason: string): BuildDecision {
  return { run: false, reason: `vercel-build refuses to run${reason} Nothing was changed.` };
}

const PRODUCTION_REFUSAL = refuse(
  " when VERCEL_ENV is production: v1.0 has no production deployment, and migrations must never " +
    "run there from a build.",
);

/**
 * One allow-list for VERCEL_ENV (architecture section 9.2, rule 1). Trimmed and lower-cased, so
 * `Production` and ` production ` are still refused. Unset or empty means a local or CI run.
 * Anything unrecognised is refused: Vercel never sets another value, so it can only be a mistake.
 * `decideBuild` adds the rows that need other variables.
 */
export function shouldRunBuild(vercelEnv: string | undefined): BuildDecision {
  const normalised = normalise(vercelEnv);
  if (normalised === "production") return PRODUCTION_REFUSAL;
  if (["", "preview", "development"].includes(normalised)) return { run: true };
  return refuse(
    ": unknown VERCEL_ENV value (expected preview or development, or unset for a local run).",
  );
}

/**
 * The full guard (architecture section 9.2, rule 1, v1.0.4). Any refusal wins, production first:
 * - `VERCEL_TARGET_ENV`: unset, empty, `preview` or `development` have no effect; `production`
 *   is refused with the production message; any other value is refused (fail closed).
 * - `VERCEL=1` (set on every Vercel build) with `VERCEL_ENV` unset or empty is refused: it means
 *   the system variables are hidden, so the environment cannot be told. Unset or empty
 *   `VERCEL_ENV` means a local or CI run only when `VERCEL` is not `1`.
 */
export function decideBuild(env: EnvSource): BuildDecision {
  const targetEnv = normalise(env["VERCEL_TARGET_ENV"]);
  if (targetEnv === "production") return PRODUCTION_REFUSAL;

  const byVercelEnv = shouldRunBuild(env["VERCEL_ENV"]);
  if (!byVercelEnv.run) return byVercelEnv;

  if (normalise(env["VERCEL_ENV"]) === "" && normalise(env["VERCEL"]) === "1") {
    return refuse(": VERCEL_ENV is missing on a Vercel build, so the environment cannot be told.");
  }
  if (!["", "preview", "development"].includes(targetEnv)) {
    return refuse(": unknown VERCEL_TARGET_ENV value (expected preview or development).");
  }
  return { run: true };
}

export interface BuildStep {
  readonly label: string;
  readonly bin: "prisma" | "next";
  readonly args: readonly string[];
}

/** The migrate, seed, build chain. Migrate and seed read DATABASE_URL_UNPOOLED (prisma.config.ts). */
export const BUILD_STEPS: readonly BuildStep[] = [
  { label: "prisma migrate deploy", bin: "prisma", args: ["migrate", "deploy"] },
  { label: "prisma db seed", bin: "prisma", args: ["db", "seed"] },
  { label: "next build", bin: "next", args: ["build"] },
];

/** Runs one step and returns its exit status; `null` means it was stopped by a signal. */
export type StepExecutor = (step: BuildStep) => number | null;

export interface BuildLog {
  info(message: string): void;
  error(message: string): void;
}

/** Runs the whole chain and returns the process exit code. Fails fast on the first problem. */
export function runVercelBuild(env: EnvSource, execute: StepExecutor, log: BuildLog): 0 | 1 {
  const decision = decideBuild(env);
  if (!decision.run) {
    log.error(decision.reason);
    return 1;
  }

  try {
    parseEnv(env);
  } catch (error) {
    if (!(error instanceof EnvValidationError)) throw error;
    log.error(`vercel-build stopped before touching the database. ${error.message}`);
    return 1;
  }

  for (const step of BUILD_STEPS) {
    log.info(`vercel-build: ${step.label}`);
    const status = execute(step);
    if (status !== 0) {
      log.error(`vercel-build: "${step.label}" failed, stopping.`);
      return 1;
    }
  }
  return 0;
}

/** Resolves a module specifier from this script's location (not the working directory). */
export type ResolvePackage = (specifier: string) => string;

const requireFromHere = createRequire(import.meta.url);
const resolveFromHere: ResolvePackage = (specifier) => requireFromHere.resolve(specifier);

/** The `bin` entry of a package manifest for the command `name`, or `undefined` if it has none. */
function binEntry(manifest: unknown, name: string): string | undefined {
  if (typeof manifest !== "object" || manifest === null || !("bin" in manifest)) return undefined;
  const { bin } = manifest;
  if (typeof bin === "string") return bin;
  if (typeof bin === "object" && bin !== null && name in bin) {
    const entry: unknown = Reflect.get(bin, name);
    return typeof entry === "string" ? entry : undefined;
  }
  return undefined;
}

/**
 * Path of a package's command script, found through the package's own `bin` field so a Prisma or
 * Next upgrade that moves the file cannot break the build. Throws when the package is not
 * installed or does not declare the command.
 */
export function resolveBinEntry(
  bin: BuildStep["bin"],
  resolvePackage: ResolvePackage = resolveFromHere,
): string {
  const manifestPath = resolvePackage(`${bin}/package.json`);
  const entry = binEntry(JSON.parse(readFileSync(manifestPath, "utf8")), bin);
  if (entry === undefined) throw new Error(`${bin} declares no ${bin} command`);
  const script = resolve(dirname(manifestPath), entry);
  if (!existsSync(script)) throw new Error(`${bin} entry point is missing`);
  return script;
}

/**
 * Runs a step with the current Node binary and fixed arguments: no shell, so nothing from the
 * environment can reach a command line, and no `.cmd` shim problems on Windows. Every early
 * failure says what went wrong (never a value), so a broken install is not mistaken for a failed
 * migration in the build log.
 */
export function spawnStep(
  step: BuildStep,
  resolvePackage: ResolvePackage = resolveFromHere,
  log: Pick<BuildLog, "error"> = console,
): number | null {
  let script: string;
  try {
    script = resolveBinEntry(step.bin, resolvePackage);
  } catch {
    log.error(
      `vercel-build: cannot find the ${step.bin} command in node_modules ` +
        "(run npm ci from the repository root).",
    );
    return 1;
  }
  const result = spawnSync(process.execPath, [script, ...step.args], {
    stdio: "inherit",
    env: process.env,
  });
  if (result.error !== undefined) {
    const code = "code" in result.error ? String(result.error.code) : "unknown";
    log.error(`vercel-build: could not start ${step.bin} (${code}).`);
    return 1;
  }
  return result.status;
}

if (import.meta.main) {
  process.exit(runVercelBuild(process.env, spawnStep, console));
}
