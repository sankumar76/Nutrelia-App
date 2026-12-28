import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, asRecord, readJson, readText } from "../../support/files";

// QA acceptance scans for NUT-19. They read the committed tree, never call the product, and fail
// on a regression of a rule the story or the architecture states. Cases AC3-05, AC3-06, AC5-06,
// AC5-07, AC7-05, AC7-07, AC9-04, AC9-07 (seed source), AC9-08, X-03, X-05, X-06 of
// docs/07-qa/NUT-19-test-cases.md.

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
const raw = (f: string) => readFileSync(f, "utf8");
/** The file without block and line comments: a rule is about code, and the prose names what it forbids. */
const stripComments = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//gu, "").replace(/(^|[^:"'`\\])\/\/.*$/gmu, "$1");
const code = (path: string) => stripComments(raw(join(ROOT, path)));
const srcFiles = () => walk(join(ROOT, "src"), isSource);

describe("AC3-05 / X-05 src/lib/age.ts is pure and takes `today` as an argument", () => {
  const age = code("src/lib/age.ts");

  it("imports only from ./dates (no server, app, components, actions)", () => {
    const imports = [...age.matchAll(/from\s+["']([^"']+)["']/gu)].map((m) => m[1]);
    expect(imports).toEqual(["./dates"]);
  });

  it("uses no local-zone or clock API on a date of birth", () => {
    for (const forbidden of [
      /new Date\(/u,
      /Date\.now/u,
      /toISOString/u,
      /getTimezoneOffset/u,
      /toLocale/u,
      /getFullYear|getMonth|getDate\(|getDay\(/u,
      /Date\.UTC/u,
    ]) {
      expect(age, String(forbidden)).not.toMatch(forbidden);
    }
  });

  it("holds no message text (NFR-10) and the literal Asia/Kolkata lives only in src/config/app.ts", () => {
    expect(raw(join(ROOT, "src/lib/age.ts"))).not.toMatch(/Enter a valid|Nutrelia is for/u);
    const holders = srcFiles()
      .filter((f) => /Asia\/Kolkata/u.test(code(rel(f))))
      .map(rel);
    expect(holders).toEqual(["src/config/app.ts"]);
  });
});

describe("AC3-06 wiring: the server decides what today is, once per request", () => {
  const action = code("src/actions/auth.ts");

  it("registerAction reads today from todayInZone(DEFAULT_TIME_ZONE) exactly once and passes it on", () => {
    expect(action.match(/todayInZone\(/gu)).toHaveLength(1);
    expect(action).toMatch(/todayInZone\(DEFAULT_TIME_ZONE\)/u);
    // The client address (NUT-97) is the third argument; today is still the one read above.
    expect(action).toMatch(
      /registerUser\(parsed\.data, today, \{ clientIp: await readClientIp\(\) \}\)/u,
    );
  });

  it("the age check comes before the schema parse and before the service call in registerAction", () => {
    const body = action.slice(action.indexOf("export async function registerAction"));
    const check = body.indexOf("checkDateOfBirth(");
    expect(check).toBeGreaterThan(-1);
    expect(check).toBeLessThan(body.indexOf("registerSchema.safeParse"));
    expect(check).toBeLessThan(body.indexOf("registerUser("));
  });

  it("registerUser checks the age before the common-password read and before any lookup or write", () => {
    const service = code("src/server/services/auth-service.ts");
    const body = service.slice(service.indexOf("export async function registerUser"));
    const check = body.indexOf("isAdult(");
    expect(check).toBeGreaterThan(-1);
    for (const later of ["isCommonPassword(", "usernameExists(", "signUpEmail("]) {
      expect(check, later).toBeLessThan(body.indexOf(later));
    }
  });

  it("no client component or hook calls isAdult/checkDateOfBirth with a browser date", () => {
    for (const file of walk(join(ROOT, "src/components"), isSource)) {
      expect(code(rel(file)), rel(file)).not.toMatch(/\b(isAdult|checkDateOfBirth|todayInZone)\b/u);
    }
  });

  it("the date input has no min or max computed from the browser clock", () => {
    const form = code("src/components/auth/register-form.tsx");
    expect(form).not.toMatch(/\b(min|max)=\{/u);
  });
});

describe("AC5-06 the only paths that create an app_user", () => {
  it("only the registration service (inside the context hook) and the demo seed create users", () => {
    const creators = [
      ...srcFiles(),
      ...walk(join(ROOT, "prisma"), isSource),
      ...walk(join(ROOT, "scripts"), isSource),
    ].filter((f) =>
      /(appUser\.(create|createMany|upsert)|signUpEmail|INSERT\s+INTO\s+"?app_user)/iu.test(
        code(rel(f)),
      ),
    );
    expect(creators.map(rel).sort()).toEqual([
      "prisma/seed/demo-accounts.ts",
      "src/server/services/auth-service.ts",
    ]);
  });

  it("no HTTP route mounts Better Auth, so /api/auth/* cannot create an account (architecture section 8)", () => {
    expect(existsSync(join(ROOT, "src/app/api/auth"))).toBe(false);
    for (const route of walk(join(ROOT, "src/app"), (f) => /route\.(ts|tsx)$/u.test(f))) {
      expect(code(rel(route)), rel(route)).not.toMatch(/toNextJsHandler|auth\.handler/u);
    }
  });

  it("the auth instance refuses a user outside a registration context (databaseHooks.user.create.before)", () => {
    const hooks = code("src/server/auth/registration.ts");
    expect(hooks).toMatch(/isUserCreateAllowed\(\) \? undefined : false/u);
    expect(code("src/server/auth/auth.ts")).toMatch(/\.\.\.registrationDatabaseHooks/u);
  });
});

describe("AC5-07 / AC9-08 the date of birth is write-only in this story", () => {
  it("no server action, route or query writes or reads date_of_birth except sign-up and the seed", () => {
    const touching = srcFiles()
      .filter((f) => /dateOfBirth|date_of_birth/u.test(code(rel(f))))
      .map(rel)
      .sort();
    // The form and its hook (client state), the contracts and the pure rule, the action, the service
    // and the registration hook. None of them is a query that reads the column.
    for (const file of touching) {
      expect(code(file), file).not.toMatch(
        /profile\.(findUnique|findFirst|findMany|update|upsert)\b|select:\s*\{[^}]*dateOfBirth/u,
      );
    }
    expect(touching).not.toContain("src/server/repositories/user-repository.ts");
  });
});

describe("AC7-05 / AC7-07 nothing on the register path reports or traces the date of birth", () => {
  it("no Sentry, captureException or console call in the register path", () => {
    for (const path of [
      "src/actions/auth.ts",
      "src/server/auth/registration.ts",
      "src/server/auth/auth.ts",
      "src/server/services/auth-service.ts",
      "src/lib/age.ts",
      "src/components/auth/use-register-form.ts",
    ]) {
      expect(code(path), path).not.toMatch(/Sentry\.|captureException|captureMessage|console\./u);
    }
  });

  it("Playwright keeps traces only on failure, and specs here use synthetic dates only", () => {
    expect(readText("playwright.config.ts")).toMatch(/trace:\s*"retain-on-failure"/u);
  });

  it.todo(
    "STORY-01.08 (Sprint 2): Sentry beforeSend strips request bodies (AC-7 Sentry half, pending by PO ruling 14730)",
  );
});

describe("AC9-04 the profile migration is expand-only and ordered after the last NUT-18 migration", () => {
  const migrations = readdirSync(join(ROOT, "prisma/migrations"))
    .filter((n) => /^\d{14}_/u.test(n))
    .sort();
  // Found by name: later stories add migrations after it, so it is no longer the newest (STORY-01.12).
  const profileIndex = migrations.findIndex((n) => /^\d{14}_profile$/u.test(n));
  if (profileIndex < 0) throw new Error("AC9-04: no migration named <14 digits>_profile was found");
  const last = migrations[profileIndex] ?? "";
  const previous = migrations[profileIndex - 1] ?? "";

  it("is the migration named _profile, directly after the auth tables, with a later timestamp", () => {
    expect(profileIndex).toBeGreaterThan(0);
    expect(last).toMatch(/_profile$/u);
    expect(previous).toMatch(/_auth_tables$/u);
    expect(last.slice(0, 14) > previous.slice(0, 14)).toBe(true);
  });

  it("contains only CREATE TYPE, CREATE TABLE and ADD CONSTRAINT (no DROP, RENAME, SET NOT NULL, or data statement)", () => {
    const sql = readText(`prisma/migrations/${last}/migration.sql`)
      .split("\n")
      .filter((line) => !line.trim().startsWith("--"))
      .join("\n");
    const statements = sql
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean);
    expect(statements.length).toBeGreaterThan(0);
    for (const statement of statements) {
      expect(statement, statement.slice(0, 60)).toMatch(
        /^(CREATE TYPE|CREATE TABLE|CREATE (UNIQUE )?INDEX|ALTER TABLE "profile" ADD CONSTRAINT)/u,
      );
    }
    // "ON DELETE CASCADE ON UPDATE CASCADE" is the foreign key action, not a data statement.
    expect(sql.replace(/ON (DELETE|UPDATE) CASCADE/giu, "")).not.toMatch(
      /\b(DROP|RENAME|INSERT|UPDATE|DELETE|TRUNCATE)\b/iu,
    );
    expect(sql).not.toMatch(/SET NOT NULL/iu);
  });
});

describe("AC9-07 the seed writes a constant adult date and no clock", () => {
  it("prisma/seed/demo-accounts.ts holds the date as a literal and no 'years ago' arithmetic", () => {
    const seed = code("prisma/seed/demo-accounts.ts");
    expect(seed).toMatch(/DEMO_DATE_OF_BIRTH = "\d{4}-\d{2}-\d{2}"/u);
    expect(seed).not.toMatch(/Date\.now|new Date\(\)|getFullYear/u);
    expect(seed).toMatch(/skipDuplicates:\s*true/u);
  });

  it("the seed guard is still first in prisma/seed/index.ts (NUT-18 AC-10)", () => {
    const index = code("prisma/seed/index.ts");
    const guard = index.indexOf("assertSeedAllowed(process.env)");
    const connect = index.indexOf("new PrismaClient(");
    expect(guard).toBeGreaterThan(-1);
    if (connect > -1) expect(guard).toBeLessThan(connect);
  });
});

describe("X-03 i18n: the new strings are en.json values, not literals in components", () => {
  it("the block message, the invalid message, the label and the hint exist in en.json exactly as the story says", () => {
    const messages = readJson("src/messages/en.json");
    const text = JSON.stringify(messages);
    expect(text).toContain(
      "Nutrelia is for people aged 18 and over, so we cannot create this account. We have not saved any of your details.",
    );
    expect(text).toContain("Enter a valid date of birth.");
    expect(text).toContain('"label":"Date of birth"');
  });

  it("neither message is hard-coded in any .ts or .tsx source", () => {
    for (const file of srcFiles()) {
      expect(raw(file), rel(file)).not.toMatch(
        /Nutrelia is for people aged|Enter a valid date of birth/u,
      );
    }
  });
});

describe("X-06 no new date library", () => {
  it("package.json has none of date-fns, dayjs, moment, luxon, temporal polyfills", () => {
    const dependencies = JSON.stringify({
      ...asRecord(readJson("package.json")["dependencies"]),
      ...asRecord(readJson("package.json")["devDependencies"]),
    });
    expect(dependencies).not.toMatch(/date-fns|dayjs|moment|luxon|temporal/iu);
  });
});
