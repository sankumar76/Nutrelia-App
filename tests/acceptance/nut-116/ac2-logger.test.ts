import { resolve } from "node:path";
import ts from "typescript";
import { afterEach, describe, expect, it, vi } from "vitest";
import { logError, logInfo, logWarn, type LogFields } from "@/server/log/log-event";
import { runWithRequestId } from "@/server/log/request-context";
import { ROOT } from "../../support/files";

// QA for NUT-116 AC-2 (redacting logger): "a field that is not on the allow-list does not compile",
// "none can appear in any line", "lines are single-line JSON". The compile claim is proved by running
// the TypeScript compiler over small programs that import the real logger; the run-time claim by
// capturing console output. `route`, `durationMs` and an opaque user ID are refused below: the product
// owner ruled (Jira 15605, option a) that they leave this story and join with NUT-220.

afterEach(() => {
  vi.restoreAllMocks();
});

const VIRTUAL_FILE = resolve(ROOT, "tests/acceptance/nut-116/__qa-virtual-program__.ts").replaceAll(
  "\\",
  "/",
);
const IMPORT = `import { logError, logInfo, logWarn } from "@/server/log/log-event";`;
const EXCESS_PROPERTY = 2353;
const NOT_ASSIGNABLE = [2322, 2345, 2769];

/**
 * Compiles one program that imports the real logger and returns, per source line, the TypeScript error
 * codes reported on it. One program for every case: building it costs seconds, not milliseconds.
 */
function diagnosticsByLine(lines: readonly string[]): Map<number, number[]> {
  const source = [IMPORT, ...lines, "export {};"].join("\n");
  const configFile = ts.readConfigFile(resolve(ROOT, "tsconfig.json"), (name) =>
    ts.sys.readFile(name),
  );
  const parsed = ts.parseJsonConfigFileContent(configFile.config, ts.sys, ROOT);
  const options: ts.CompilerOptions = {
    ...parsed.options,
    noEmit: true,
    incremental: false,
    plugins: undefined,
    types: ["node"],
  };
  const host = ts.createCompilerHost(options);
  const readFile = host.readFile.bind(host);
  const fileExists = host.fileExists.bind(host);
  const getSourceFile = host.getSourceFile.bind(host);
  host.fileExists = (name) => name === VIRTUAL_FILE || fileExists(name);
  host.readFile = (name) => (name === VIRTUAL_FILE ? source : readFile(name));
  host.getSourceFile = (name, languageVersion, onError, shouldCreate) =>
    name === VIRTUAL_FILE
      ? ts.createSourceFile(name, source, languageVersion, true)
      : getSourceFile(name, languageVersion, onError, shouldCreate);
  const program = ts.createProgram([VIRTUAL_FILE], options, host);
  const file = program.getSourceFile(VIRTUAL_FILE);
  if (file === undefined) throw new Error("the virtual program was not created");
  const byLine = new Map<number, number[]>();
  for (const diagnostic of program.getSemanticDiagnostics(file)) {
    const line = file.getLineAndCharacterOfPosition(diagnostic.start ?? 0).line; // 0 is the import
    byLine.set(line, [...(byLine.get(line) ?? []), diagnostic.code]);
  }
  return byLine;
}

const ALLOWED_CASES = [
  `logError("x.y", { code: "P2002", reason: "unexpected", status: 500, key_type: "ACCOUNT" });`,
  `logInfo("x.y", { code: "A" });`,
  `logWarn("x.y", {});`,
  `logWarn("x.y");`,
];
// The names the AC lists as never allowed in a line, plus the request ID (it comes from the carrier).
const REFUSED_FIELDS = [
  "email",
  "name",
  "username",
  "dateOfBirth",
  "password",
  "body",
  "requestBody",
  "q",
  "searchTerm",
  "message",
  "error",
  "stack",
  "cookie",
  "authorization",
  "ip",
  "requestId",
  // PO ruling (Jira 15605, option a): not in the v1.0 allow-list; they join with NUT-220.
  "route",
  "durationMs",
  "userId",
  "user_id",
  "level",
  "event",
];
const WRONG_TYPES: ReadonlyArray<readonly [string, string]> = [
  ["status as text", `logError("x.y", { status: "500" });`],
  ["key_type outside the enum", `logError("x.y", { key_type: "user@example.test" });`],
  ["code as a number", `logError("x.y", { code: 500 });`],
  ["reason as an object", `logError("x.y", { reason: { email: "user@example.test" } });`],
  ["an event that is not a string", `logError(42, {});`],
];

describe("QA-2.1 a field that is not on the allow-list does not compile (AC-2)", () => {
  const lines: string[] = [];
  const row = (statement: string): number => lines.push(statement); // 1-based row = line index in the source
  const allowed = ALLOWED_CASES.map(row);
  const refused = REFUSED_FIELDS.flatMap((field) =>
    ["logError", "logInfo", "logWarn"].map((level) => ({
      field,
      level,
      row: row(`${level}("x.y", { code: "A", ${field}: "user@example.test" });`),
    })),
  );
  const typed = WRONG_TYPES.map(([label, statement]) => ({ label, row: row(statement) }));
  const byLine = diagnosticsByLine(lines);

  it("compiles every allowed field on all three levels (control)", () => {
    for (const line of allowed) expect(byLine.get(line) ?? [], `line ${String(line)}`).toEqual([]);
  });

  it.each(REFUSED_FIELDS)("refuses the field %s on error, info and warn lines", (field) => {
    for (const entry of refused.filter((candidate) => candidate.field === field)) {
      expect(byLine.get(entry.row) ?? [], `${entry.level} with ${field}`).toContain(
        EXCESS_PROPERTY,
      );
    }
  });

  it.each(WRONG_TYPES.map(([label]) => label))("refuses a wrong type: %s", (label) => {
    const entry = typed.find((candidate) => candidate.label === label);
    expect((byLine.get(entry?.row ?? -1) ?? []).some((code) => NOT_ASSIGNABLE.includes(code))).toBe(
      true,
    );
  });
});

function captured(): { error: string[]; info: string[]; warn: string[]; log: string[] } {
  const lines = {
    error: [] as string[],
    info: [] as string[],
    warn: [] as string[],
    log: [] as string[],
  };
  vi.spyOn(console, "error").mockImplementation((...args: unknown[]) =>
    lines.error.push(args.join(" ")),
  );
  vi.spyOn(console, "info").mockImplementation((...args: unknown[]) =>
    lines.info.push(args.join(" ")),
  );
  vi.spyOn(console, "warn").mockImplementation((...args: unknown[]) =>
    lines.warn.push(args.join(" ")),
  );
  vi.spyOn(console, "log").mockImplementation((...args: unknown[]) =>
    lines.log.push(args.join(" ")),
  );
  return lines;
}

describe("QA-2.2 every line is single-line JSON on the right stream (AC-2)", () => {
  it("writes exactly one string to console.error, console.info and console.warn, and nothing to console.log", () => {
    const out = captured();
    logError("test.error", { code: "A" });
    logInfo("test.info", { code: "B" });
    logWarn("test.warn", { code: "C" });
    expect(out.error).toHaveLength(1);
    expect(out.info).toHaveLength(1);
    expect(out.warn).toHaveLength(1);
    expect(out.log).toEqual([]);
    expect(JSON.parse(out.error[0] ?? "")).toEqual({
      level: "error",
      event: "test.error",
      code: "A",
    });
    expect(JSON.parse(out.info[0] ?? "")).toEqual({ level: "info", event: "test.info", code: "B" });
    expect(JSON.parse(out.warn[0] ?? "")).toEqual({ level: "warn", event: "test.warn", code: "C" });
  });

  it("with no fields the line holds the level and the event only", () => {
    const out = captured();
    logError("test.only");
    expect(JSON.parse(out.error[0] ?? "")).toEqual({ level: "error", event: "test.only" });
  });

  it.each([
    ["line feed", "a\nb"],
    ["carriage return", "a\rb"],
    ["CR LF and a forged line", 'x\r\n{"level":"error","event":"forged"}'],
    ["line separator U+2028", "a\u2028b"],
    ["paragraph separator U+2029", "a\u2029b"],
    ["NUL", "a\0b"],
    ["quotes and backslashes", 'a"b\\c'],
    ["10,000 characters", "x".repeat(10_000)],
  ])("a reason with %s stays one line and parses back unchanged", (_label, reason) => {
    const out = captured();
    logError("test.hostile", { reason });
    logWarn("test.hostile", { reason });
    logInfo("test.hostile", { reason });
    for (const line of [...out.error, ...out.warn, ...out.info]) {
      expect(line).not.toMatch(/[\n\r]/);
      expect(JSON.parse(line)).toMatchObject({ reason, event: "test.hostile" });
    }
  });

  it("an event name with a line break is escaped too", () => {
    const out = captured();
    logError("evil\nevent");
    expect(out.error[0]).not.toContain("\n");
    expect(JSON.parse(out.error[0] ?? "")).toMatchObject({ event: "evil\nevent" });
  });
});

describe("QA-2.3 the run-time filter: only the four known fields and the carrier ID are ever written (AC-2, QLT-04)", () => {
  const EMAIL = "user@example.test";
  const asFields = (value: object): LogFields => value;

  it("drops an unknown key carried by a variable the compiler never saw as a literal", () => {
    const out = captured();
    const fields = { code: "X", email: EMAIL };
    logError("test.e", asFields(fields));
    expect(JSON.parse(out.error[0] ?? "")).toEqual({ level: "error", event: "test.e", code: "X" });
  });

  it("drops the keys of a spread (the Prisma meta idiom), on every level", () => {
    const out = captured();
    const meta = { target: EMAIL, driver: "pg" };
    logError("test.e", asFields({ code: "P2002", ...meta }));
    logWarn("test.e", asFields({ code: "P2002", ...meta }));
    logInfo("test.e", asFields({ code: "P2002", ...meta }));
    for (const line of [...out.error, ...out.warn, ...out.info]) {
      expect(line).not.toContain(EMAIL);
      expect(line).not.toContain("driver");
    }
  });

  it("a smuggled event or level cannot replace the real one, on every level", () => {
    const out = captured();
    const forged = asFields({ code: "X", event: "forged", level: "info" });
    logError("real.event", forged);
    logWarn("real.event", forged);
    logInfo("real.event", forged);
    expect(JSON.parse(out.error[0] ?? "")).toMatchObject({ level: "error", event: "real.event" });
    expect(JSON.parse(out.warn[0] ?? "")).toMatchObject({ level: "warn", event: "real.event" });
    expect(JSON.parse(out.info[0] ?? "")).toMatchObject({ level: "info", event: "real.event" });
  });

  it("a smuggled requestId is not written outside a request, and loses to the carrier inside one", () => {
    const out = captured();
    logError("test.e", asFields({ requestId: "forged-request-id" }));
    expect(out.error[0]).not.toContain("forged-request-id");
    expect(JSON.parse(out.error[0] ?? "")).not.toHaveProperty("requestId");
    runWithRequestId("real-request-id-1", () => {
      logError("test.e", asFields({ requestId: "forged-request-id" }));
    });
    expect(JSON.parse(out.error[1] ?? "")).toMatchObject({ requestId: "real-request-id-1" });
  });

  it("keeps the four allowed fields, with falsy values (0 and the empty string) intact", () => {
    const out = captured();
    logError("test.e", { status: 0, code: "", reason: "r", key_type: "IP" });
    expect(JSON.parse(out.error[0] ?? "")).toEqual({
      level: "error",
      event: "test.e",
      status: 0,
      code: "",
      reason: "r",
      key_type: "IP",
    });
  });

  it("a key that only the prototype carries is not read into the line", () => {
    const out = captured();
    const fields = Object.create({ email: EMAIL }) as Record<string, unknown>;
    fields["code"] = "X";
    logError("test.e", asFields(fields));
    expect(out.error[0]).not.toContain(EMAIL);
  });
});
