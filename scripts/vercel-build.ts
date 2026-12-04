import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { EnvValidationError, parseEnv, type EnvSource } from "../src/server/config/env-schema.ts";

// Vercel runs this through the `vercel-build` npm script (architecture section 9.2). Order:
//   (a) VERCEL_ENV guard, (b) environment check, (c) migrate, seed, build.
// Nothing touches the database before (a) and (b) pass. Messages name variables, never values.

export type BuildDecision =
  { readonly run: true } | { readonly run: false; readonly reason: string };

/**
 * One allow-list for VERCEL_ENV (architecture section 9.2, rule 1). Trimmed and lower-cased, so
 * `Production` and ` production ` are still refused. Unset or empty means a local or CI run.
 * Anything unrecognised is refused: Vercel never sets another value, so it can only be a mistake.
 */
export function shouldRunBuild(vercelEnv: string | undefined): BuildDecision {
  const normalised = (vercelEnv ?? "").trim().toLowerCase();
  if (normalised === "production") {
    return {
      run: false,
      reason:
        "vercel-build refuses to run when VERCEL_ENV is production: v1.0 has no production " +
        "deployment, and migrations must never run there from a build. Nothing was changed.",
    };
  }
  if (["", "preview", "development"].includes(normalised)) return { run: true };
  return {
    run: false,
    reason:
      "vercel-build refuses to run: unknown VERCEL_ENV value (expected preview or development, " +
      "or unset for a local run). Nothing was changed.",
  };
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
  const decision = shouldRunBuild(env["VERCEL_ENV"]);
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

const BIN_PATHS = {
  prisma: ["node_modules", "prisma", "build", "index.js"],
  next: ["node_modules", "next", "dist", "bin", "next"],
} as const;

/**
 * Runs a step with the current Node binary and fixed arguments: no shell, so nothing from the
 * environment can reach a command line, and no `.cmd` shim problems on Windows.
 */
export function spawnStep(step: BuildStep): number | null {
  const script = resolve(process.cwd(), ...BIN_PATHS[step.bin]);
  if (!existsSync(script)) return 1;
  return spawnSync(process.execPath, [script, ...step.args], { stdio: "inherit", env: process.env })
    .status;
}

if (import.meta.main) {
  process.exit(runVercelBuild(process.env, spawnStep, console));
}
