import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  TEST_AUTH_SECRET,
  TEST_DEV_PAGES_KEY,
  TEST_RATE_LIMIT_SECRET,
} from "../support/auth-secret";
import {
  BUILD_STEPS,
  decideBuild,
  resolveBinEntry,
  runVercelBuild,
  shouldRunBuild,
  spawnStep,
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
  BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
  RATE_LIMIT_HMAC_SECRET: TEST_RATE_LIMIT_SECRET,
  DEV_PAGES_KEY: TEST_DEV_PAGES_KEY,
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

describe("decideBuild: VERCEL and VERCEL_TARGET_ENV (architecture 9.2 rule 1, v1.0.4; SEC-01)", () => {
  it.each([
    ["VERCEL=1 with VERCEL_ENV unset", { VERCEL: "1" }],
    ["VERCEL=1 with VERCEL_ENV empty", { VERCEL: "1", VERCEL_ENV: "" }],
    ["VERCEL=1 with VERCEL_ENV blank", { VERCEL: " 1 ", VERCEL_ENV: "   " }],
  ])("refuses %s: the environment cannot be told", (_label, env) => {
    const decision = decideBuild(env);
    expect(decision.run).toBe(false);
    if (!decision.run) expect(decision.reason).toContain("VERCEL_ENV is missing on a Vercel build");
  });

  it.each(["production", "Production", " PRODUCTION "])(
    "refuses VERCEL_TARGET_ENV=%j with the production message, even when VERCEL_ENV is preview",
    (value) => {
      const decision = decideBuild({ VERCEL_ENV: "preview", VERCEL_TARGET_ENV: value });
      expect(decision.run).toBe(false);
      if (!decision.run) expect(decision.reason).toContain("VERCEL_ENV is production");
    },
  );

  it.each(["staging", "prod", "preview2", "qa"])(
    "refuses the custom environment VERCEL_TARGET_ENV=%j (fail closed) without echoing it",
    (value) => {
      const decision = decideBuild({ VERCEL_ENV: "preview", VERCEL_TARGET_ENV: value });
      expect(decision.run).toBe(false);
      if (!decision.run) {
        expect(decision.reason).toContain("unknown VERCEL_TARGET_ENV");
        expect(decision.reason).not.toContain(value);
      }
    },
  );

  it("the production message wins over every other refusal", () => {
    for (const env of [
      { VERCEL_TARGET_ENV: "production", VERCEL_ENV: "staging" },
      { VERCEL_TARGET_ENV: "production", VERCEL: "1" },
      { VERCEL_TARGET_ENV: "staging", VERCEL_ENV: "production" },
    ]) {
      const decision = decideBuild(env);
      expect(decision.run).toBe(false);
      if (!decision.run) expect(decision.reason).toContain("VERCEL_ENV is production");
    }
  });

  it.each([
    ["VERCEL_TARGET_ENV unset", {}],
    ["VERCEL_TARGET_ENV empty", { VERCEL_TARGET_ENV: "" }],
    ["VERCEL_TARGET_ENV=preview", { VERCEL_TARGET_ENV: "preview" }],
    ["VERCEL_TARGET_ENV=development", { VERCEL_TARGET_ENV: "Development" }],
  ])("%s has no effect on a preview build", (_label, extra) => {
    expect(decideBuild({ VERCEL: "1", VERCEL_ENV: "preview", ...extra })).toEqual({ run: true });
  });

  it.each([
    ["a local run (no VERCEL, no VERCEL_ENV)", {}],
    ["a CI run (VERCEL unset, VERCEL_ENV empty)", { VERCEL_ENV: "" }],
    ["VERCEL=0 with VERCEL_ENV unset", { VERCEL: "0" }],
  ])("still runs for %s", (_label, env) => {
    expect(decideBuild(env)).toEqual({ run: true });
  });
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
      expect(
        runVercelBuild({ ...validEnv, ...extra, VERCEL_ENV: "production" }, execute, log),
      ).toBe(1);
      expect(calls).toEqual([]);
    }
  });

  it.each([
    ["VERCEL=1 with VERCEL_ENV unset", { VERCEL: "1", VERCEL_ENV: undefined }],
    ["VERCEL=1 with VERCEL_ENV empty", { VERCEL: "1", VERCEL_ENV: "" }],
    ["VERCEL_TARGET_ENV=production", { VERCEL_TARGET_ENV: "production" }],
    ["VERCEL_TARGET_ENV=Production", { VERCEL_TARGET_ENV: "Production" }],
    ["VERCEL_TARGET_ENV=staging", { VERCEL_TARGET_ENV: "staging" }],
  ])(
    "SEC-01 %s exits 1 with zero executor calls, even with a complete environment",
    (_label, extra) => {
      const { calls, execute, log, messages } = recorder();
      const env: Record<string, string | undefined> = { ...validEnv, ...extra };
      expect(runVercelBuild(env, execute, log)).toBe(1);
      expect(calls).toEqual([]);
      const output = messages.join(" ");
      expect(output).toContain("refuses to run");
      expect(output).not.toContain(validEnv.DATABASE_URL_UNPOOLED);
    },
  );

  it.each(["", "preview", "development"])(
    "SEC-01 VERCEL_TARGET_ENV=%j on a preview build still runs the whole chain",
    (value) => {
      const { calls, execute, log } = recorder();
      const env = { ...validEnv, VERCEL: "1", VERCEL_TARGET_ENV: value };
      expect(runVercelBuild(env, execute, log)).toBe(0);
      expect(calls).toHaveLength(3);
    },
  );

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

  // NUT-98 AC-6 (C46): a preview without the developer pages key would serve /dev/* open.
  it.each([undefined, "", "   ", "too-short"])(
    "AC-6 a preview build with DEV_PAGES_KEY=%j stops before any step and names only the variable",
    (value) => {
      const { calls, execute, log, messages } = recorder();
      const env: Record<string, string | undefined> = { ...validEnv, DEV_PAGES_KEY: value };
      expect(runVercelBuild(env, execute, log)).toBe(1);
      expect(calls).toEqual([]);
      const text = messages.join("\n");
      expect(text).toContain("DEV_PAGES_KEY (");
      if (value !== undefined && value.trim() !== "") expect(text).not.toContain(value);
    },
  );

  // NUT-98 SEC-02: a Vercel deployment is hosted whatever APP_ENV says.
  it.each(["ci", "local"])(
    "SEC-02 a Vercel build with APP_ENV=%s stops before any step and names the variables only",
    (appEnv) => {
      const { calls, execute, log, messages } = recorder();
      const env = { ...validEnv, VERCEL: "1", VERCEL_ENV: "preview", APP_ENV: appEnv };
      expect(runVercelBuild(env, execute, log)).toBe(1);
      expect(calls).toEqual([]);
      const text = messages.join("\n");
      expect(text).toContain("APP_ENV (invalid)");
      expect(text).toContain("VERCEL");
      expect(text).toContain("VERCEL_ENV");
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
    const result = run({
      VERCEL_ENV: "production",
      DATABASE_URL_UNPOOLED: `postgresql://u:${SENTINEL}@127.0.0.1:1/d`,
    });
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

describe("finding and starting the step commands (a broken install must say so)", () => {
  const scratch = mkdtempSync(join(tmpdir(), "nutrelia-vercel-build-"));
  afterAll(() => {
    rmSync(scratch, { recursive: true, force: true });
  });

  const probe: BuildStep = { label: "probe", bin: "prisma", args: ["3"] };

  /** A fake installed package; returns the path of its package.json, as a resolver would. */
  function fakePackage(name: string, manifest: object, files: Record<string, string> = {}): string {
    const directory = join(scratch, name);
    mkdirSync(directory, { recursive: true });
    const manifestPath = join(directory, "package.json");
    writeFileSync(manifestPath, JSON.stringify(manifest));
    for (const [file, content] of Object.entries(files))
      writeFileSync(join(directory, file), content);
    return manifestPath;
  }

  function messagesOf(): { messages: string[]; log: { error(message: string): void } } {
    const messages: string[] = [];
    return { messages, log: { error: (message) => messages.push(message) } };
  }

  it("finds the real prisma and next entry points through each package's own bin field", () => {
    expect(resolveBinEntry("prisma")).toContain("prisma");
    expect(resolveBinEntry("next")).toContain("next");
  });

  it("accepts a bin given as a string and as an object", () => {
    const asString = fakePackage("as-string", { bin: "cli.js" }, { "cli.js": "" });
    const asObject = fakePackage("as-object", { bin: { prisma: "cli.js" } }, { "cli.js": "" });
    expect(resolveBinEntry("prisma", () => asString)).toBe(join(scratch, "as-string", "cli.js"));
    expect(resolveBinEntry("prisma", () => asObject)).toBe(join(scratch, "as-object", "cli.js"));
  });

  it("names the command and returns 1 when the package is not installed", () => {
    const { messages, log } = messagesOf();
    const status = spawnStep(
      probe,
      () => {
        throw new Error("Cannot find module");
      },
      log,
    );
    expect(status).toBe(1);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain("cannot find the prisma command");
    expect(messages[0]).toContain("npm ci");
  });

  it("rejects a package that declares no such command, and a bin file that is missing", () => {
    const noBin = fakePackage("no-bin", { name: "x" });
    const otherBin = fakePackage("other-bin", { bin: { other: "cli.js" } }, { "cli.js": "" });
    const missingFile = fakePackage("missing-file", { bin: { prisma: "gone.js" } });
    expect(() => resolveBinEntry("prisma", () => noBin)).toThrow("declares no prisma command");
    expect(() => resolveBinEntry("prisma", () => otherBin)).toThrow("declares no prisma command");
    expect(() => resolveBinEntry("prisma", () => missingFile)).toThrow("entry point is missing");

    const { messages, log } = messagesOf();
    expect(spawnStep(probe, () => missingFile, log)).toBe(1);
    expect(messages[0]).toContain("cannot find the prisma command");
  });

  it("runs the entry point with Node and returns its exit status", () => {
    const manifest = fakePackage(
      "exit-code",
      { bin: { prisma: "cli.js" } },
      { "cli.js": "process.exit(Number(process.argv[2]));" },
    );
    const { messages, log } = messagesOf();
    expect(spawnStep(probe, () => manifest, log)).toBe(3);
    expect(messages).toEqual([]);
  });
});
