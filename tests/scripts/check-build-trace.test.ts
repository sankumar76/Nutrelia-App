import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  checkTraces,
  findTraceFile,
  isTraceFile,
  readTraceFile,
  strayEntries,
  traceIncludes,
  type TraceFile,
} from "../../scripts/check-build-trace";

const FILE = "data/auth/common-passwords.txt";
const roots: string[] = [];

/** A fake project root with a trace file for /register listing `entries`. */
function fakeBuild(entries: readonly string[] | null, group = "(auth)"): string {
  const root = mkdtempSync(join(tmpdir(), "nutrelia-trace-"));
  roots.push(root);
  if (entries !== null) {
    const nft = join(root, ".next", "server", "app", group, "register", "page.js.nft.json");
    mkdirSync(join(nft, ".."), { recursive: true });
    writeFileSync(nft, JSON.stringify({ version: 1, files: entries }));
  }
  return root;
}

afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
});

describe("isTraceFile and readTraceFile (STD-05)", () => {
  it("accepts the shape Next.js writes", () => {
    expect(isTraceFile({ version: 1, files: ["../a.js"] })).toBe(true);
    expect(isTraceFile({ version: 1, files: [] })).toBe(true);
  });

  it.each([
    null,
    "x",
    3,
    [],
    {},
    { version: "1", files: [] },
    { version: 1, files: "a" },
    { version: 1, files: [1] },
  ])("rejects %j", (value) => {
    expect(isTraceFile(value)).toBe(false);
  });

  it("fails with a message that names the file when the content has another shape", () => {
    const root = fakeBuild(null);
    const path = join(root, "odd.nft.json");
    writeFileSync(path, JSON.stringify({ version: 2, entries: [] }));
    expect(() => readTraceFile(path)).toThrow(/odd\.nft\.json is not a Next\.js trace file/);
  });
});

describe("findTraceFile", () => {
  it("finds a route's trace inside its route group folder", () => {
    const root = fakeBuild([], "(auth)");
    const found = findTraceFile(join(root, ".next"), "/register");
    expect(found?.endsWith(join("(auth)", "register", "page.js.nft.json"))).toBe(true);
  });

  it("finds it with no route group, and with a nested group", () => {
    expect(findTraceFile(join(fakeBuild([], "."), ".next"), "/register")).toBeDefined();
    expect(
      findTraceFile(join(fakeBuild([], join("(a)", "(b)")), ".next"), "/register"),
    ).toBeDefined();
  });

  it("does not mistake another route for this one", () => {
    expect(findTraceFile(join(fakeBuild([], "(auth)"), ".next"), "/login")).toBeUndefined();
    expect(findTraceFile(join(fakeBuild([], "(auth)"), ".next"), "/")).toBeUndefined();
  });

  it("is undefined when nothing was built", () => {
    expect(findTraceFile(join(fakeBuild(null), ".next"), "/register")).toBeUndefined();
  });
});

describe("traceIncludes", () => {
  const trace: TraceFile = { version: 1, files: ["../../../../data/auth/common-passwords.txt"] };

  it("resolves entries against the trace file's folder", () => {
    const folder = resolve("/project/.next/server/app/register");
    expect(traceIncludes(trace, folder, resolve("/project", FILE))).toBe(true);
  });

  it("is false for another file or another place", () => {
    const folder = resolve("/project/.next/server/app/register");
    expect(traceIncludes(trace, folder, resolve("/project/data/auth/other.txt"))).toBe(false);
    expect(traceIncludes(trace, folder, resolve("/elsewhere", FILE))).toBe(false);
  });
});

describe("checkTraces (AC-3: the list ships with the register route)", () => {
  const entry = "../../../../../data/auth/common-passwords.txt";

  it("passes when the route's trace lists the file", () => {
    expect(checkTraces(fakeBuild([entry]))).toEqual([]);
  });

  it("fails and names the route and file when the trace lacks it", () => {
    const problems = checkTraces(fakeBuild(["../../../../../package.json"]));
    expect(problems).toEqual([`/register: ${FILE} is not in the build trace`]);
  });

  it("fails when there is no trace file, so a missing build cannot pass", () => {
    const problems = checkTraces(fakeBuild(null));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("/register: no trace file");
  });

  it("checks every route and file it is given", () => {
    const problems = checkTraces(fakeBuild([entry]), { "/register": [FILE, "data/auth/x.txt"] });
    expect(problems).toEqual(["/register: data/auth/x.txt is not in the build trace"]);
  });
});

describe("a trace that holds the whole project (dynamic file access)", () => {
  const folder = resolve("/project/.next/server/app/(auth)/register");

  it("flags docs, the agent folder, env files and CLAUDE.md, not source or data", () => {
    const trace: TraceFile = {
      version: 1,
      files: [
        "../../../../../docs/readme.md",
        "../../../../../.claude/settings.json",
        "../../../../../.env.local",
        "../../../../../CLAUDE.md",
        "../../../../../src/server/auth/auth.ts",
        "../../../../../data/auth/common-passwords.txt",
        "../../../../../node_modules/better-auth/index.js",
      ],
    };
    expect(strayEntries(trace, folder, resolve("/project"))).toEqual([
      "../../../../../docs/readme.md",
      "../../../../../.claude/settings.json",
      "../../../../../.env.local",
      "../../../../../CLAUDE.md",
    ]);
  });

  it("makes checkTraces fail even when the wanted file is present", () => {
    const root = fakeBuild([
      "../../../../../data/auth/common-passwords.txt",
      "../../../../../CLAUDE.md",
    ]);
    const problems = checkTraces(root);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("must not ship");
  });
});
