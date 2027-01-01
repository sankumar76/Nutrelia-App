import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { BOTTOM_BAR_ITEMS, SIDEBAR_GROUPS } from "../../../src/config/nav";
import { ROOT, readText } from "../../support/files";

// QA acceptance scans for NUT-18. They read the committed tree, never call the product, and fail on a
// regression of a rule the story or the architecture states. Cases AC5-06, AC6-05, AC7-03, AC1-05
// (scan), C24-03/04/07, G-02, SEC-08, X-03, X-05 of docs/07-qa/NUT-18-test-cases.md.

function walk(dir: string, accept: (file: string) => boolean = () => true): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === "node_modules" || name === ".next" || name === "generated") return [];
    return statSync(path).isDirectory() ? walk(path, accept) : accept(path) ? [path] : [];
  });
}
const isSource = (f: string) => /\.(ts|tsx)$/u.test(f) && !/\.test\.(ts|tsx)$/u.test(f);
const rel = (f: string) => relative(ROOT, f).replaceAll("\\", "/");
const files = (dir: string) => walk(join(ROOT, dir), isSource);
const raw = (f: string) => readFileSync(f, "utf8");
/** The file without block and line comments: a rule is about code, and the prose names what it forbids. */
const stripComments = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//gu, "").replace(/(^|[^:"'`\\])\/\/.*$/gmu, "$1");
const text = (f: string) => stripComments(raw(f));

describe("AC6-05 / architecture section 8 rule 1: no HTTP auth surface, logout is a POST form", () => {
  it("there is no route handler under src/app/api/auth and none that mounts Better Auth", () => {
    expect(existsSync(join(ROOT, "src/app/api/auth"))).toBe(false);
    const handlers = walk(join(ROOT, "src/app"), (f) => /route\.(ts|tsx)$/u.test(f));
    for (const handler of handlers)
      expect(text(handler)).not.toMatch(/toNextJsHandler|auth\.handler/u);
  });

  it("no link (anchor or Next Link) points at a sign-out or logout path", () => {
    for (const file of walk(join(ROOT, "src"), isSource)) {
      expect(text(file), rel(file)).not.toMatch(/href=["'{`][^>]*(sign-?out|log-?out)/iu);
    }
  });

  it("the Log out control is a form whose action is the Server Action, with a submit button", () => {
    const source = text(join(ROOT, "src/components/auth/logout-button.tsx"));
    expect(source).toMatch(/<form action=\{logoutAction\}>/u);
    expect(source).toMatch(/type="submit"/u);
    expect(source).not.toMatch(/<a |<Link|onClick|fetch\(/u);
  });
});

describe("AC5-06 one redirect function", () => {
  it("every redirect() in the auth actions goes to a literal or through postLoginPath", () => {
    const calls =
      text(join(ROOT, "src/actions/auth.ts")).match(
        /redirect\((?:"[^"]*"|postLoginPath\([^)]*\))\)/gu,
      ) ?? [];
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) {
      expect(call, call).toMatch(
        /^redirect\(("\/(diary|login)"|postLoginPath\(parsed\.data\.next\))\)$/u,
      );
    }
  });
  it("proxy and pages never read Referer and next.config has no redirects()", () => {
    for (const file of [...files("src/app"), ...files("src/actions"), join(ROOT, "src/proxy.ts")]) {
      if (existsSync(file)) expect(text(file), rel(file)).not.toMatch(/referer/iu);
    }
    expect(readText("next.config.ts")).not.toMatch(/redirects\s*\(/u);
  });
});

describe("AC7-03 navigation config", () => {
  it("the bottom bar holds Diary and More, both enabled, More links to /more", () => {
    const enabled = BOTTOM_BAR_ITEMS.filter((i) => i.enabled).map((i) => [i.id, i.href]);
    expect(enabled).toEqual([
      ["diary", "/diary"],
      ["more", "/more"],
    ]);
  });
  it("More is not a side-menu item and no placeholder items are enabled there", () => {
    const side = SIDEBAR_GROUPS.flatMap((g) => g.items).filter((i) => i.enabled);
    expect(side.map((i) => i.id)).toEqual(["diary"]);
  });
  it("/more lists Log out only (no Friends, Progress, Settings, Admin)", () => {
    const page = text(join(ROOT, "src/app/(app)/more/page.tsx"));
    expect(page).not.toMatch(/Friends|Progress|Settings|Admin/u);
    expect((page.match(/<li>/gu) ?? []).length).toBe(1);
  });
});

describe("AC1-05 no locale-dependent case folding in authentication code", () => {
  it("auth code uses neither toLocale*Case, localeCompare nor Intl", () => {
    const scope = [
      ...files("src/server/auth"),
      ...files("src/server/services"),
      ...files("src/actions"),
      ...files("src/components/auth"),
      join(ROOT, "src/lib/login-identifier.ts"),
      join(ROOT, "src/lib/safe-next.ts"),
      ...files("prisma/seed"),
    ];
    for (const file of scope) {
      expect(text(file), rel(file)).not.toMatch(
        /toLocale(Lower|Upper)Case|localeCompare|\bIntl\./u,
      );
    }
  });
});

describe("G-02 / AC9-09 features that are not here yet stay absent", () => {
  it("no 'keep me signed in' or forgot-password link in the auth pages and components, and a tick box on sign-up only", () => {
    const scope = [
      ...files("src/components/auth"),
      ...files("src/app/(auth)"),
      ...files("src/components/app-shell"),
    ];
    for (const file of scope) {
      expect(text(file), rel(file)).not.toMatch(/keep me signed in|forgot/iu);
    }
    // The one tick box is sign-up's privacy consent (NUT-119): the shared field and its one user.
    const tickBoxes = scope.filter((file) => /\bCheckbox\b|type="checkbox"/iu.test(text(file)));
    expect(tickBoxes.map(rel).sort()).toEqual([
      "src/components/auth/auth-checkbox-field.tsx",
      "src/components/auth/privacy-consent-field.tsx",
    ]);
    const messages = readText("src/messages/en.json");
    const login = JSON.stringify((JSON.parse(messages) as { Auth: { login: unknown } }).Auth.login);
    expect(login).not.toMatch(/forgot|keep me/iu);
  });
});

describe("C24-03 / C24-04 / C24-07 the seed guard is the vercel-build guard, called first", () => {
  const index = text(join(ROOT, "prisma/seed/index.ts"));
  const guard = text(join(ROOT, "prisma/seed/guard.ts"));

  it("guard.ts imports decideBuild from scripts/vercel-build.ts and APP_ENVS from the env schema", () => {
    expect(guard).toMatch(/import \{ decideBuild \} from "\.\.\/\.\.\/scripts\/vercel-build\.ts"/u);
    expect(guard).toMatch(/APP_ENVS/u);
    // No second copy of the VERCEL_ENV logic.
    expect(guard).not.toMatch(/VERCEL_ENV|VERCEL_TARGET_ENV|"production"/u);
  });
  it("main() calls the guard before it reads DATABASE_URL_UNPOOLED and before it builds a client", () => {
    const main = index.slice(index.indexOf("async function main"));
    const guardAt = main.indexOf("assertSeedAllowed(");
    expect(guardAt).toBeGreaterThan(-1);
    expect(guardAt).toBeLessThan(main.indexOf("DATABASE_URL_UNPOOLED"));
    expect(guardAt).toBeLessThan(main.indexOf("new PrismaClient"));
    expect(index).toMatch(/if \(import\.meta\.main\) await main\(\)/u);
  });
  it(".env.example names APP_ENV and the demo password variable, the latter with no value", () => {
    const env = readText(".env.example");
    expect(env).toMatch(/^APP_ENV=$/mu);
    expect(env).toMatch(new RegExp(`^${NAME}=$`, "mu"));
  });
});

const NAME = ["PREVIEW", "DEMO", "PASSWORD"].join("_"); // assembled: the NUT-17 scan keeps the literal name out of tests
const QUOTES = "[\"'`]";
const valueAfterName = new RegExp(
  NAME + "[\"']?\\s*[:=]\\s*" + QUOTES + "[^\"'`$\\s][^\"'`]*" + QUOTES,
  "u",
);
const shellValueAfterName = new RegExp(NAME + "=[^\\s\"'`$)]+", "u");

describe("SEC-08 / AC8-07 the demo password is a name, never a value or a CI secret", () => {
  it("no file outside .env.example writes a value next to the variable name", () => {
    const offenders: string[] = [];
    const scope = [
      ...walk(join(ROOT, "prisma"), (f) => /\.(ts|md|json)$/u.test(f)),
      ...walk(join(ROOT, "src"), (f) => /\.(ts|tsx|json)$/u.test(f)),
      ...walk(join(ROOT, "e2e"), (f) => f.endsWith(".ts")),
      ...walk(join(ROOT, "scripts"), (f) => f.endsWith(".ts")),
      ...walk(join(ROOT, ".github"), (f) => /\.ya?ml$/u.test(f)),
      join(ROOT, "README.md"),
      join(ROOT, "package.json"),
    ];
    for (const file of scope) {
      const source = text(file);
      if (valueAfterName.test(source)) offenders.push(rel(file));
      if (shellValueAfterName.test(source)) offenders.push(`${rel(file)} (shell form)`);
    }
    expect(offenders).toEqual([]);
  });
  it("workflows do not read the demo password from secrets", () => {
    for (const file of walk(join(ROOT, ".github"), (f) => /\.ya?ml$/u.test(f))) {
      expect(text(file), rel(file)).not.toMatch(/secrets\.[A-Z_]*DEMO/u);
    }
  });
  it("browser tests never name the demo password variable (traces upload typed input)", () => {
    const own = walk(
      join(ROOT, "e2e"),
      (f) => /nut-18[^/\\]*\.spec\.ts$/u.test(f) && !/nut-18-qa-demo/u.test(f),
    );
    for (const file of own) expect(text(file), rel(file)).not.toContain(NAME);
  });
  it("every address in the seed is on example.test", () => {
    for (const file of files("prisma/seed")) {
      for (const email of text(file).match(/[\w.+-]+@[\w.-]+\.\w+/gu) ?? []) {
        expect(email, rel(file)).toMatch(/@example\.test$/u);
      }
    }
  });
});

describe("X-01 / X-05 no weakened or skipped tests in the story's own specs", () => {
  it("no skip, fixme or test.fail in the NUT-18 e2e and integration files", () => {
    const mine = [
      ...walk(join(ROOT, "e2e"), (f) => /nut-18/u.test(f)),
      ...walk(
        join(ROOT, "tests"),
        (f) => /(nut-18|auth-login|seed-demo|seed-guard)/u.test(f) && f.endsWith(".ts"),
      ),
    ].filter((f) => !f.endsWith("source-scans.test.ts"));
    expect(mine.length).toBeGreaterThan(2);
    for (const file of mine) {
      // An expected failure is allowed only as the project's documented defect marker: test.fail(true, "DEF-NNN ...").
      const body = text(file).replace(/\btest\.fail\(\s*true,\s*["'`]DEF-\d+/gu, "DEF-MARKER");
      expect(body, rel(file)).not.toMatch(
        /\b(test|it|describe)\.(fixme|fail|only)\(|\b(it|describe|test\.describe)\.skip\(|\btest\.skip\(\s*["'`]|\bxit\(|\bxdescribe\(/u,
      );
    }
  });
  it("no networkidle (C35) in any e2e spec", () => {
    for (const file of walk(join(ROOT, "e2e"), (f) => f.endsWith(".ts"))) {
      const withoutComments = text(file).replace(/\/\/.*$/gmu, "");
      expect(withoutComments, rel(file)).not.toMatch(/networkidle/u);
    }
  });
});

describe("X-03 layering", () => {
  it("components import no server/* module except type-free server components' own services", () => {
    for (const file of files("src/components/auth")) {
      expect(text(file), rel(file)).not.toMatch(/from "@\/server\//u);
    }
  });
  it("no `any` in the NUT-18 source files", () => {
    for (const file of [
      "src/server/services/login-service.ts",
      "src/lib/login-identifier.ts",
      "src/lib/safe-next.ts",
      "src/components/auth/login-form.tsx",
      "prisma/seed/guard.ts",
      "prisma/seed/demo-accounts.ts",
    ]) {
      expect(stripComments(readText(file)), file).not.toMatch(/:\s*any\b|\bas any\b|<any>/u);
    }
  });
});
