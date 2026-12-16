import { expect } from "vitest";
import { sentryContractProblems, type Repository } from "../../support/sentry-contract";
import { REASON, type Reason } from "../../support/sentry-contract-core";
import { COMPLIANT_INIT, INSTRUMENTATION_PATH, file, repo } from "../nut-19/c73-fixtures";

// QA fixtures for NUT-211 (C82): the Sentry tripwire v1.0.21 boot-order rules (architecture section 8 T4).
// Black box: only `sentryContractProblems` is called. Written from the acceptance criteria on the Jira
// issue and from architecture section 8 T4 / section 16 v1.0.21, not from the developer's tests.
// Everything is synthetic: no DSN, key or personal data.

export { REASON };
export const R = "process.env.NEXT_RUNTIME";
export const IMPORT = 'await import("./sentry.server.config");';
export const ENV_IMPORT = 'import { getEnv } from "@/server/config/env";';
export const NODE_PATH = "src/instrumentation-node.ts";

export interface Booted {
  readonly repository: Repository;
  /** 1-based line of the init-file import in src/instrumentation.ts. */
  readonly line: number;
}

/** Lines indented by `depth` two-space steps. */
export function indent(depth: number, ...lines: string[]): string {
  return lines.map((line) => `${"  ".repeat(depth)}${line}`).join("\n");
}

/** Shape (a): the lines inside `if (R === "nodejs") { ... }`. */
export function inNode(...inner: string[]): string {
  return [`  if (${R} === "nodejs") {`, indent(2, ...inner), "  }"].join("\n");
}

/** Shape (b): `if (R !== "nodejs") return;` directly in the body, then the lines. */
export function afterReturn(...rest: string[]): string {
  return [`  if (${R} !== "nodejs") return;`, indent(1, ...rest)].join("\n");
}

export function lineOfImport(source: string): number {
  // 0 when the source holds no init-file import (the real file as it is today).
  return source.split("\n").findIndex((line) => line.includes("./sentry.server.config")) + 1;
}

/** src/instrumentation.ts whose `register` has `body`; `header` precedes it (getEnv bound by default). */
export function boot(body: string, header: string = ENV_IMPORT, signature = "register()"): Booted {
  const source = `${header}\nexport async function ${signature} {\n${body}\n}\n`;
  return withInstrumentation(source);
}

/** The compliant init file plus `source` as src/instrumentation.ts. */
export function withInstrumentation(
  source: string,
  extra: ReadonlyArray<ReturnType<typeof file>> = [],
): Booted {
  return {
    repository: repo([], { files: [COMPLIANT_INIT, file(INSTRUMENTATION_PATH, source), ...extra] }),
    line: lineOfImport(source),
  };
}

export function problems(repository: Repository): string[] {
  return sentryContractProblems(repository);
}

export function expectPasses(booted: Booted): void {
  expect(problems(booted.repository)).toEqual([]);
}

/**
 * Fails closed: a T4 problem that names the file and the import's line, says why (`reason`: GUARD, MISSING
 * or UNBOUND, C83 (3), NUT-214 AC-3) and cites section 8 T4 (v1.0.21).
 */
export function expectFailsClosed(
  booted: Booted,
  reason: Reason,
  path = INSTRUMENTATION_PATH,
  line = booted.line,
): void {
  const escaped = path.replaceAll(".", String.raw`\.`);
  expect(problems(booted.repository)).toContainEqual(
    expect.stringMatching(
      new RegExp(
        `^T4 \\(.*\\) ${escaped}:${String(line)}: ${reason}: .*architecture section 8 T4 \\(v1\\.0\\.21\\)`,
      ),
    ),
  );
}

/** Fails closed on a rule that exists since v1.0.20 (its message need not cite v1.0.21), naming file, line and reason. */
export function expectFailsOnOldRule(booted: Booted, reason: Reason): void {
  expect(problems(booted.repository)).toContainEqual(
    expect.stringMatching(
      new RegExp(`^T4 \\(.*\\) src/instrumentation\\.ts:${String(booted.line)}: ${reason}: `),
    ),
  );
}
