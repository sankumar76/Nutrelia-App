import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { AUTH_EVENTS } from "@/server/log/auth-events";
import { OPS_EVENTS } from "@/server/log/ops-events";
import { ROOT } from "../../support/files";

// QA for NUT-116 AC-3 (one auth event-name set). The oracle is typed here from the architecture
// section 9.3 "Auth log events" catalogue (v1.0.22) and the AC text, not read from `src/`, so a
// change to the set and to the developer's own test together cannot pass unnoticed.

const CATALOGUE = [
  "auth.login.succeeded",
  "auth.login.failed",
  "auth.login.throttled",
  "auth.login.error", // renamed from login.failed by this story
  "auth.logout",
  "auth.logout.repaired",
  "auth.logout.error", // renamed from logout.failed by this story
  "register.failed", // keeps its catalogue name
  "auth.signup.throttled",
  "auth.throttle.failed",
  "auth.throttle.fault",
  "auth.throttle.bookkeeping_failed",
  "auth.throttle.ip_fallback",
] as const;

const OLD_NAMES = ["login.failed", "logout.failed"];
const SET_FILE = "src/server/log/auth-events.ts";
const OPS_FILE = "src/server/log/ops-events.ts";
/** The email and health events of architecture 9.3 (v1.0.27 R5; two NUT-98 events added by v1.0.29, C100), typed here from the ruling. */
const OPS_CATALOGUE = [
  "email.outbox.write_failed",
  "email.outbox.copy_failed",
  "email.provider.rejected",
  "email.provider.failed",
  "health.db.failed",
  "email.preview.recipient_refused",
  "email.outbox.purge_failed",
  // NUT-153 AC-7 (architecture section 9.3, v1.0.46): the line of `onRequestError`.
  "request.failed",
] as const;

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

/** Every string literal (plain, no-substitution template and template parts) of a file, with its line. */
function literals(path: string): { text: string; line: number }[] {
  const text = readFileSync(path, "utf8");
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  const found: { text: string; line: number }[] = [];
  const visit = (node: ts.Node): void => {
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      found.push({
        text: node.text,
        line: file.getLineAndCharacterOfPosition(node.getStart()).line + 1,
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

/** `AUTH_EVENTS.X` or `OPS_EVENTS.X`, or a condition whose every branch is one (the throttle picks between two names). */
function isFromSet(node: ts.Expression): boolean {
  if (ts.isParenthesizedExpression(node)) return isFromSet(node.expression);
  if (ts.isConditionalExpression(node))
    return isFromSet(node.whenTrue) && isFromSet(node.whenFalse);
  return (
    ts.isPropertyAccessExpression(node) &&
    ts.isIdentifier(node.expression) &&
    (node.expression.text === "AUTH_EVENTS" || node.expression.text === "OPS_EVENTS")
  );
}

const SRC_FILES = sourceFiles(join(ROOT, "src")).map((path) => ({
  path,
  rel: relative(ROOT, path).replaceAll("\\", "/"),
}));

describe("QA-3.1 the set is the 13-event catalogue (AC-3)", () => {
  it("holds exactly the 13 catalogue names: none missing, none extra, none twice", () => {
    const values = Object.values(AUTH_EVENTS);
    expect(values).toHaveLength(13);
    expect(new Set(values).size).toBe(13);
    expect([...values].sort()).toEqual([...CATALOGUE].sort());
  });

  it("renames only the two faults; refusals stay auth.login.failed; register.failed is kept", () => {
    const values: string[] = Object.values(AUTH_EVENTS);
    for (const old of OLD_NAMES) expect(values).not.toContain(old);
    expect(values).toContain("auth.login.error");
    expect(values).toContain("auth.logout.error");
    expect(values).toContain("auth.login.failed");
    expect(values).toContain("register.failed");
  });

  it("has upper-case constant names for its keys", () => {
    for (const key of Object.keys(AUTH_EVENTS)) expect(key).toMatch(/^[A-Z][A-Z0-9_]+$/);
  });
});

describe("QA-3.2 no auth event name is written as a literal in src/ (AC-3)", () => {
  const OWN_FILES = SRC_FILES.filter(({ rel }) => rel !== SET_FILE && rel !== OPS_FILE);

  it("no catalogue name or old name appears as a whole string literal outside the set", () => {
    const hits = OWN_FILES.flatMap(({ path, rel }) =>
      literals(path)
        .filter(({ text }) => [...CATALOGUE, ...OPS_CATALOGUE, ...OLD_NAMES].includes(text))
        .map(({ text, line }) => `${rel}:${String(line)} ${text}`),
    );
    expect(hits).toEqual([]);
  });

  // The developer's scan matches only names that are already in the catalogue (QLT-07). This one is
  // wider: an `auth.` literal of any spelling, so a name added without a catalogue entry is caught.
  it("no string literal outside the two sets looks like an event (auth|email|health.<word>[.<word>])", () => {
    const hits = OWN_FILES.flatMap(({ path, rel }) =>
      literals(path)
        .filter(({ text }) => /^(auth|email|health)\.[a-z][a-z_]*(\.[a-z][a-z_]*)*$/.test(text))
        .map(({ text, line }) => `${rel}:${String(line)} ${text}`),
    );
    expect(hits).toEqual([]);
  });

  it("every logError, logInfo and logWarn call in src/server takes its event from AUTH_EVENTS or OPS_EVENTS", () => {
    const calls: string[] = [];
    const bad: string[] = [];
    for (const { path, rel } of SRC_FILES) {
      if (rel === "src/server/log/log-event.ts" || !rel.startsWith("src/")) continue;
      const file = ts.createSourceFile(
        path,
        readFileSync(path, "utf8"),
        ts.ScriptTarget.Latest,
        true,
      );
      const visit = (node: ts.Node): void => {
        if (
          ts.isCallExpression(node) &&
          ts.isIdentifier(node.expression) &&
          ["logError", "logInfo", "logWarn"].includes(node.expression.text)
        ) {
          const first = node.arguments[0];
          const where = `${rel}:${String(file.getLineAndCharacterOfPosition(node.getStart()).line + 1)}`;
          calls.push(where);
          if (first === undefined || !isFromSet(first))
            bad.push(`${where} ${first?.getText() ?? "(no argument)"}`);
        }
        ts.forEachChild(node, visit);
      };
      visit(file);
    }
    // The services that emit the catalogue events call the logger; if this drops to 0 the scan is blind.
    expect(calls.length).toBeGreaterThanOrEqual(10);
    expect(bad).toEqual([]);
  });

  it("every one of the 13 members is used somewhere in src/ other than its own definition, except the two named as not yet emitted", () => {
    const text = OWN_FILES.map(({ path }) => readFileSync(path, "utf8")).join("\n");
    const unused = Object.keys(AUTH_EVENTS).filter((key) => !text.includes(`AUTH_EVENTS.${key}`));
    // AC-3: THROTTLE_IP_FALLBACK is emitted by NUT-118, not here. Nothing else may be unused.
    expect(unused).toEqual(["THROTTLE_IP_FALLBACK"]);
  });
});

describe("QA-3.3 the email and health events are one constant set (AC-1 (a) and (b), architecture 9.3, R5)", () => {
  it("OPS_EVENTS holds exactly the eight ruled names", () => {
    expect([...Object.values(OPS_EVENTS)].sort()).toEqual([...OPS_CATALOGUE].sort());
  });

  it("no auth event and no ops event share a name", () => {
    const all = [...Object.values(AUTH_EVENTS), ...Object.values(OPS_EVENTS)];
    expect(new Set(all).size).toBe(all.length);
  });

  it("every OPS_EVENTS member is used by a call site in src/", () => {
    const text = SRC_FILES.filter(({ rel }) => rel !== OPS_FILE)
      .map(({ path }) => readFileSync(path, "utf8"))
      .join("\n");
    const unused = Object.keys(OPS_EVENTS).filter((key) => !text.includes(`OPS_EVENTS.${key}`));
    expect(unused).toEqual([]);
  });

  it("no console.error, console.warn, console.info or console.log is left in src/ outside the logger and the boot refusal", () => {
    const allowed = new Set(["src/server/log/log-event.ts", "src/instrumentation-node.ts"]);
    const hits = SRC_FILES.filter(({ rel }) => !allowed.has(rel)).flatMap(({ path, rel }) => {
      const lines = readFileSync(path, "utf8").split("\n");
      return lines.flatMap((text, index) =>
        /\bconsole\.(error|warn|info|log)\(/.test(text) ? [`${rel}:${String(index + 1)}`] : [],
      );
    });
    expect(hits).toEqual([]);
  });
});
