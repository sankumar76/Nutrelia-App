import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import {
  BUILD_STEPS,
  runVercelBuild,
  shouldRunBuild,
  type BuildLog,
  type BuildStep,
  type StepExecutor,
} from "../../scripts/vercel-build";

const SENTINEL = "SENTINEL_SECRET_7f3a9c";
const validEnv = {
  VERCEL_ENV: "preview",
  APP_ENV: "preview",
  EMAIL_TRANSPORT: "outbox",
  DATABASE_URL: "postgresql://user:password@host-pooler.example.test/app",
  DATABASE_URL_UNPOOLED: "postgresql://user:password@host.example.test/app",
} as const;

function recorder(results: readonly (number | null)[] = []) {
  const calls: string[] = [];
  const execute: StepExecutor = (step: BuildStep) => {
    calls.push(step.label);
    const index = calls.length - 1;
    // `null` is a real result here (a signal), so it must not fall through to the default.
    return index < results.length ? (results[index] ?? null) : 0;
  };
  const messages: string[] = [];
  const log: BuildLog = {
    info: (message) => messages.push(message),
    error: (message) => messages.push(message),
  };
  return { calls, execute, log, messages };
}

describe("shouldRunBuild: one allow-list for VERCEL_ENV (AC-3, AC-4, architecture 9.2 rule 1)", () => {
  it.each([
    ["preview", "preview"],
    ["development", "development"],
    ["unset", undefined],
    ["empty", ""],
    ["whitespace only", "   "],
    ["padded and mixed case", " Preview "],
  ])("runs for %s", (_label, value) => {
    expect(shouldRunBuild(value)).toEqual({ run: true });
  });

  it.each(["production", "Production", "PRODUCTION", " production", "production ", "production\n"])(
    "AC-4 refuses %j and says why",
    (value) => {
      const decision = shouldRunBuild(value);
      expect(decision.run).toBe(false);
      if (!decision.run) {
        expect(decision.reason).toContain("VERCEL_ENV is production");
        expect(decision.reason).toContain("refuses to run");
      }
    },
  );

  it.each(["staging", "prod", "test", "preview2", "production-eu"])(
    "AC-3 refuses the unknown value %j (fail closed) without echoing it",
    (value) => {
      const decision = shouldRunBuild(value);
      expect(decision.run).toBe(false);
      if (!decision.run) {
        expect(decision.reason).toContain("unknown VERCEL_ENV");
        expect(decision.reason).not.toContain(value);
      }
    },
  );
});

describe("runVercelBuild: order, guards, fail-fast (AC-3, AC-4)", () => {
  it("AC-3 runs migrate, then seed, then build, and nothing else", () => {
    const { calls, execute, log } = recorder();
    expect(runVercelBuild(validEnv, execute, log)).toBe(0);
    expect(calls).toEqual(["prisma migrate deploy", "prisma db seed", "next build"]);
  });

  it("AC-3 the step list is the same chain, with fixed arguments", () => {
    expect(BUILD_STEPS.map((step) => [step.bin, ...step.args])).toEqual([
      ["prisma", "migrate", "deploy"],
      ["prisma", "db", "seed"],
      ["next", "build"],
    ]);
  });

  it("AC-4 production exits 1 with the message and starts no step", () => {
    const { calls, execute, log, messages } = recorder();
    expect(runVercelBuild({ ...validEnv, VERCEL_ENV: "production" }, execute, log)).toBe(1);
    expect(calls).toEqual([]);
    expect(messages.join("\n")).toContain("refuses to run when VERCEL_ENV is production");
  });

  it("AC-4 the production refusal comes before the environment check, even when variables are missing", () => {
    const { calls, execute, log, messages } = recorder();
    expect(runVercelBuild({ VERCEL_ENV: "production" }, execute, log)).toBe(1);
    expect(calls).toEqual([]);
    expect(messages.join("\n")).toContain("VERCEL_ENV is production");
    expect(messages.join("\n")).not.toContain("DATABASE_URL_UNPOOLED");
  });

  it("AC-4 no other variable can bypass the production guard", () => {
    for (const extra of [{ APP_ENV: "local" }, { CI: "true" }, { VERCEL_TARGET_ENV: "preview" }]) {
      const { calls, execute, log } = recorder();
      expect(runVercelBuild({ ...validEnv, ...extra, VERCEL_ENV: "production" }, execute, log)).toBe(1);
      expect(calls).toEqual([]);
    }
  });

  it("an unknown VERCEL_ENV exits 1 and starts no step", () => {
    const { calls, execute, log } = recorder();
    expect(runVercelBuild({ ...validEnv, VERCEL_ENV: "staging" }, execute, log)).toBe(1);
    expect(calls).toEqual([]);
  });

  it.each(["DATABASE_URL_UNPOOLED", "DATABASE_URL", "APP_ENV", "EMAIL_TRANSPORT"] as const)(
    "a missing %s fails before any step, naming the variable (architecture 9.2 rule 2)",
    (name) => {
      const { calls, execute, log, messages } = recorder();
      const env: Record<string, string | undefined> = { ...validEnv, [name]: undefined };
      expect(runVercelBuild(env, execute, log)).toBe(1);
      expect(calls).toEqual([]);
      expect(messages.join("\n")).toContain(`${name} (missing)`);
    },
  );

  it("a malformed database URL fails before any step and its value never reaches the log", () => {
    const { calls, execute, log, messages } = recorder();
    const env = { ...validEnv, DATABASE_URL_UNPOOLED: `mysql://user:${SENTINEL}@host/db` };
    expect(runVercelBuild(env, execute, log)).toBe(1);
    expect(calls).toEqual([]);
    expect(messages.join("\n")).toContain("DATABASE_URL_UNPOOLED (invalid)");
    expect(messages.join("\n")).not.toContain(SENTINEL);
  });

  it("a whitespace-only DATABASE_URL_UNPOOLED is rejected before any step", () => {
    const { calls, execute, log } = recorder();
    expect(runVercelBuild({ ...validEnv, DATABASE_URL_UNPOOLED: "   " }, execute, log)).toBe(1);
    expect(calls).toEqual([]);
  });

  it("a failing migration stops the chain: no seed, no build, exit 1", () => {
    const { calls, execute, log } = recorder([1]);
    expect(runVercelBuild(validEnv, execute, log)).toBe(1);
    expect(calls).toEqual(["prisma migrate deploy"]);
  });

  it("a failing seed stops the chain: no build, exit 1", () => {
    const { calls, execute, log } = recorder([0, 2]);
    expect(runVercelBuild(validEnv, execute, log)).toBe(1);
    expect(calls).toEqual(["prisma migrate deploy", "prisma db seed"]);
  });

  it("a failing build exits 1", () => {
    const { calls, execute, log } = recorder([0, 0, 1]);
    expect(runVercelBuild(validEnv, execute, log)).toBe(1);
    expect(calls).toHaveLength(3);
  });

  it("a step stopped by a signal counts as a failure", () => {
    const { calls, execute, log } = recorder([null]);
    expect(runVercelBuild(validEnv, execute, log)).toBe(1);
    expect(calls).toEqual(["prisma migrate deploy"]);
  });
});

describe("the real script as a child process (Node type stripping, no shell)", () => {
  function run(env: Record<string, string>) {
    return spawnSync(process.execPath, ["scripts/vercel-build.ts"], {
      encoding: "utf8",
      // A minimal environment: no .env value or developer variable can leak into the result.
      env: { NODE_ENV: "test", PATH: process.env["PATH"] ?? "", ...env },
    });
  }

  it("AC-4 exits 1 with the production message before anything else happens", () => {
    const result = run({ VERCEL_ENV: "production", DATABASE_URL_UNPOOLED: `postgresql://u:${SENTINEL}@127.0.0.1:1/d` });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("refuses to run when VERCEL_ENV is production");
    expect(result.stdout + result.stderr).not.toContain(SENTINEL);
    expect(result.stdout).not.toContain("prisma migrate deploy");
  });

  it("exits 1 naming the missing variable when the environment is incomplete", () => {
    const result = run({ VERCEL_ENV: "preview", APP_ENV: "preview", EMAIL_TRANSPORT: "outbox" });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("DATABASE_URL_UNPOOLED (missing)");
    expect(result.stdout).not.toContain("prisma migrate deploy");
  });
});
