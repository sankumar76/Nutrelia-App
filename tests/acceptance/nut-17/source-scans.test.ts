import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ERROR_REASONS, REASON_CODE } from "../../../src/lib/errors";
import { ROOT, filesUnder, readJson, readText } from "../../support/files";

// NUT-17 QA: structural facts read from the repository (no database, no server). Each case names the
// acceptance criterion or QA case it proves. A "deny by default" rule is only as good as the scan
// that would notice a page without the guard, so the scans go through every file, not a fixed list.

const src = filesUnder("src").filter((file) => /\.(ts|tsx)$/.test(file));
const product = src.filter((file) => !/\.test\.(ts|tsx)$/.test(file));
const text = (file: string): string => readFileSync(resolve(ROOT, file), "utf8");
/** The code of a file without comments and string-free of line comments, enough for import scans. */
const code = (file: string): string =>
  text(file)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

describe("AC1-08 the pinned stack", () => {
  const manifest = readJson("package.json");
  const dependencies = { ...(manifest["dependencies"] as Record<string, string>) };

  it.each(["better-auth", "@node-rs/argon2", "react-hook-form", "zod", "@hookform/resolvers"])(
    "%s is an exact version (no caret, tilde or tag)",
    (name) => {
      expect(dependencies[name], name).toMatch(/^\d+\.\d+\.\d+$/);
    },
  );

  it("better-auth is 1.x and the lockfile holds the same version", () => {
    expect(dependencies["better-auth"]).toMatch(/^1\./);
    const lock = readJson("package-lock.json");
    const packages = lock["packages"] as Record<string, { version?: string }>;
    expect(packages["node_modules/better-auth"]?.version).toBe(dependencies["better-auth"]);
    expect(packages["node_modules/@node-rs/argon2"]?.version).toBe(dependencies["@node-rs/argon2"]);
  });

  it("G-08 the lockfile carries the Linux x64 (gnu) native Argon2 package Vercel and CI install", () => {
    const lock = readJson("package-lock.json");
    const packages = Object.keys(lock["packages"] as Record<string, unknown>);
    expect(packages).toContain("node_modules/@node-rs/argon2-linux-x64-gnu");
    expect(packages).toContain("node_modules/@node-rs/argon2-win32-x64-msvc");
  });

  it("email verification is not required at sign-in, and the username plugin has the story's rules", () => {
    const auth = code("src/server/auth/auth.ts");
    expect(auth).toMatch(/requireEmailVerification:\s*false/);
    // Round 1 (STD-02): the rules are written once, in the Zod-free contract file, and read by the
    // Better Auth configuration.
    const rules = code("src/lib/contracts/auth-fields.ts");
    expect(auth).toMatch(/minUsernameLength:\s*USERNAME_MIN_LENGTH/);
    expect(auth).toMatch(/maxUsernameLength:\s*USERNAME_MAX_LENGTH/);
    expect(auth).toMatch(/usernameValidator:\s*\(value\)\s*=>\s*USERNAME_PATTERN\.test\(value\)/);
    expect(rules).toMatch(/USERNAME_MIN_LENGTH\s*=\s*3/);
    expect(rules).toMatch(/USERNAME_MAX_LENGTH\s*=\s*20/);
    expect(rules).toMatch(/\^\[A-Za-z0-9_\]\+\$/);
    expect(auth).toMatch(/transaction:\s*true/);
    expect(auth).toMatch(/rateLimit:\s*\{\s*enabled:\s*false/);
    expect(auth).toMatch(/disableIpTracking:\s*true/);
    expect(auth).toMatch(/disableSessionRefresh:\s*true/);
    // nextCookies() is the last plugin.
    expect(auth.lastIndexOf("nextCookies()")).toBeGreaterThan(auth.lastIndexOf("username({"));
  });

  it("privileged and later-story columns are not settable through the library's input", () => {
    const auth = code("src/server/auth/auth.ts");
    for (const field of [
      "role",
      "status",
      "deletionRequestedAt",
      "deletionScheduledFor",
      "consentVersion",
      "consentAt",
      "disclaimerAt",
    ]) {
      expect(auth, field).toMatch(new RegExp(`${field}:\\s*\\{[^}]*input:\\s*false`));
    }
  });
});

describe("AC-9 / SEC-01 no authentication HTTP surface exists", () => {
  it("there is no src/app/api/auth route of any shape", () => {
    expect(existsSync(resolve(ROOT, "src/app/api/auth"))).toBe(false);
    expect(product.filter((file) => /^src\/app\/api\/auth/.test(file))).toEqual([]);
  });

  it("nothing hands the Better Auth handler to Next.js (toNextJsHandler) or calls auth.handler", () => {
    for (const file of product) {
      expect(code(file), file).not.toMatch(/toNextJsHandler|\.handler\(/);
    }
  });

  it("next.config.ts has no redirects() entry (architecture C20)", () => {
    expect(code("next.config.ts")).not.toMatch(/\bredirects\s*[:(]/);
  });
});

describe("AC3-05 / AC3-06 the common-password list stays on the server and calls nothing", () => {
  it("the list module is server-only and uses no network library or URL", () => {
    const file = "src/server/auth/common-passwords.ts";
    expect(text(file).trimStart().startsWith('import "server-only"')).toBe(true);
    expect(code(file)).not.toMatch(
      /\bfetch\b|node:https?|axios|undici|node:net|XMLHttpRequest|https?:\/\//,
    );
  });

  it("no pwned-password service is referenced anywhere in src", () => {
    for (const file of src) expect(text(file), file).not.toMatch(/haveibeenpwned|pwnedpasswords/i);
  });

  it("nothing under src/lib or src/components imports the list module", () => {
    const importers = product.filter(
      (file) => /^src\/(lib|components)\//.test(file) && /common-passwords/.test(code(file)),
    );
    expect(importers).toEqual([]);
  });
});

describe("AC-8 deny by default, structurally (AC8-06)", () => {
  const guardCall = /\brequire(User|ActionUser|VerifiedUser)\s*\(/;
  const appPages = product.filter(
    (file) => /^src\/app\/\(app\)\//.test(file) && /\/(page|layout|route)\.tsx?$/.test(file),
  );

  it("there is something to scan: the (app) layout and both Diary pages", () => {
    expect(appPages).toEqual(
      expect.arrayContaining([
        "src/app/(app)/layout.tsx",
        "src/app/(app)/diary/page.tsx",
        "src/app/(app)/diary/[date]/page.tsx",
      ]),
    );
  });

  it("every page, layout and route under (app) calls a guard", () => {
    const unguarded = appPages.filter((file) => !guardCall.test(code(file)));
    expect(unguarded).toEqual([]);
  });

  it("every exported function of an action file other than the auth actions calls a guard", () => {
    const actionFiles = product.filter(
      (file) => /^src\/actions\/[^/]+\.ts$/.test(file) && !/\/auth\.ts$/.test(file),
    );
    const unguarded = actionFiles.filter((file) => !guardCall.test(code(file)));
    expect(unguarded).toEqual([]);
  });

  it("the (app) layout calls requireUser() before reading anything else", () => {
    const layout = code("src/app/(app)/layout.tsx");
    expect(layout.indexOf("requireUser(")).toBeGreaterThan(-1);
    expect(layout.indexOf("requireUser(")).toBeLessThan(layout.indexOf("cookies()"));
  });

  it("sensitivity: the scan notices a page that lost its guard", () => {
    const stripped = code("src/app/(app)/diary/page.tsx").replace(/requireUser\s*\(/g, "noop(");
    expect(guardCall.test(stripped)).toBe(false);
  });

  it("proxy.ts reads no database and imports no auth library (architecture section 6)", () => {
    const proxy = code("src/proxy.ts");
    expect(proxy).not.toMatch(/@\/server\/(db|auth|repositories|services)|better-auth|prisma/);
  });

  it("AC8-07 the placeholder user is gone and nothing imports it", () => {
    expect(existsSync(resolve(ROOT, "src/components/app-shell/placeholder-user.ts"))).toBe(false);
    expect(product.filter((file) => /placeholder-user|PLACEHOLDER_USER/.test(text(file)))).toEqual(
      [],
    );
  });
});

describe("AC9-07 nothing sensitive is logged (scan)", () => {
  const authFiles = product.filter(
    (file) =>
      /^src\/server\/auth\//.test(file) ||
      file === "src/server/services/auth-service.ts" ||
      file === "src/actions/auth.ts" ||
      file === "src/server/repositories/user-repository.ts",
  );

  it("no console call exists in the auth server code", () => {
    for (const file of authFiles) expect(code(file), file).not.toMatch(/\bconsole\./);
  });

  it("every logError call passes only fixed words or codes, never an input, body or error object", () => {
    for (const file of authFiles) {
      for (const call of code(file).matchAll(/logError\(([^;]*?)\);/gs)) {
        expect(call[1], file).not.toMatch(
          /\b(input|body|error|password|email|username|err)\b\s*[,})]/,
        );
      }
    }
  });

  it("the logger's field list cannot carry free text", () => {
    const fields = code("src/server/log/log-event.ts");
    expect(fields).not.toMatch(/message\??:|body\??:|email\??:|password\??:|error\??:/);
  });

  it("Better Auth's own logger and telemetry are switched off", () => {
    const auth = code("src/server/auth/auth.ts");
    expect(auth).toMatch(/logger:\s*\{\s*disabled:\s*true/);
    expect(auth).toMatch(/telemetry:\s*\{\s*enabled:\s*false/);
  });
});

describe("AC9-09 secrets and configuration", () => {
  it("BETTER_AUTH_SECRET is required with a minimum length of 32", () => {
    const schema = code("src/server/config/env-schema.ts");
    expect(schema).toMatch(/BETTER_AUTH_SECRET:\s*z\.string\(\)\.min\(MIN_AUTH_SECRET_LENGTH\)/);
    expect(schema).toMatch(/MIN_AUTH_SECRET_LENGTH\s*=\s*32/);
    // Deliberate change (NUT-97 AC-18 b): the throttle key joins the base object, required everywhere.
    expect(schema).toMatch(
      /RATE_LIMIT_HMAC_SECRET:\s*z\.string\(\)\.min\(MIN_AUTH_SECRET_LENGTH\)/,
    );
  });

  it(".env.example lists BETTER_AUTH_SECRET with an empty value (git blob, never the working copy)", () => {
    const example = execFileSync("git", ["show", "HEAD:.env.example"], {
      cwd: ROOT,
      encoding: "utf8",
    });
    expect(example).toMatch(/^BETTER_AUTH_SECRET=\s*$/m);
  });

  it("CI generates a throwaway signing key and references no repository secret for it", () => {
    const workflow = readText(".github/workflows/ci.yml");
    expect(workflow).toMatch(/BETTER_AUTH_SECRET=\$secret/);
    expect(workflow).not.toMatch(/secrets\.BETTER_AUTH|secrets\.RATE_LIMIT|secrets\.PREVIEW_DEMO/);
  });

  it("playwright.config.ts uses a labelled non-secret value only when the shell has none", () => {
    const config = readText("playwright.config.ts");
    expect(config).toMatch(/BETTER_AUTH_SECRET"\]\s*\?\?\s*E2E_AUTH_SECRET/);
    expect(config).toMatch(/not-a-real-secret/);
  });

  it("the preview demo password never appears in a test, a spec or a support file", () => {
    for (const file of [...filesUnder("e2e"), ...filesUnder("tests")].filter((name) =>
      /\.(ts|tsx)$/.test(name),
    )) {
      // The NUT-11 env test lists the name as a variable owned by a later story; no value is involved.
      if (/nut-17\/source-scans|seed-scan|nut-11\/ac6-env|nut-12/.test(file)) continue;
      expect(readText(file), file).not.toMatch(/PREVIEW_DEMO_PASSWORD/);
    }
  });

  // QLT-01: the NUT-18 seed tests take the variable's name from the seed (`DEMO_PASSWORD_VARIABLE`),
  // so the rule above covers them. This one sees through that alias: a value written in a test, as
  // `{ [PASSWORD_VARIABLE]: "literal" }`, must not pass either. Generated values (a call or a
  // template with `${`) are the only kind a test may hand the seed.
  it("no test passes a written-out demo password through the variable's alias", () => {
    for (const file of filesUnder("tests").filter((name) => /\.(ts|tsx)$/.test(name))) {
      if (/nut-17\/source-scans/.test(file)) continue;
      expect(readText(file), file).not.toMatch(
        /\[(?:DEMO_)?PASSWORD_VARIABLE\]\s*:\s*["'`][^"'`$]{8,}["'`]/,
      );
    }
  });
});

describe("G-03 a tick box of sign-up brings its server check (the C30 gate rule)", () => {
  const files = product.filter((file) => /^src\/(app\/\(auth\)|components\/auth)\//.test(file));

  it("the only Checkbox is the shared sign-up tick box, and there is no disclaimer field yet (NUT-120)", () => {
    expect(files.length).toBeGreaterThan(4);
    const boxes = files.filter((file) =>
      /<Checkbox|ui\/checkbox|type="checkbox"/i.test(code(file)),
    );
    expect(boxes).toEqual(["src/components/auth/auth-checkbox-field.tsx"]);
    for (const file of [...files, "src/lib/contracts/auth.ts"]) {
      expect(code(file), file).not.toMatch(/disclaimer/i);
    }
  });

  it("the register form shows the consent field (NUT-119 AC-3)", () => {
    expect(code("src/components/auth/register-form.tsx")).toMatch(/<PrivacyConsentField\b/);
  });

  it("the server takes the consent only as z.literal(true) (NUT-119 AC-4)", () => {
    expect(code("src/lib/contracts/auth.ts")).toMatch(/privacyConsent\s*=\s*z\.literal\(true\b/);
  });
});

describe("X-03 / X-04 layers, codes, types", () => {
  it("the auth components and lib import no server code (layer rule; the NUT-15 preview banner is a server component that reads the env and is not part of this story)", () => {
    for (const file of product.filter((name) => /^src\/(components\/auth|lib)\//.test(name))) {
      expect(code(file), file).not.toMatch(/from\s+["']@\/server\//);
    }
  });

  it("the register action is thin: it imports the service, not the library or the database", () => {
    const action = code("src/actions/auth.ts");
    expect(action).toMatch(/@\/server\/services\/auth-service/);
    expect(action).not.toMatch(/better-auth|@\/server\/db|@prisma|@\/server\/repositories/);
  });

  it("no `any` in the new product code", () => {
    const fresh = product.filter((file) =>
      /auth|password|register|safe-next|zod-form|field-errors/.test(file),
    );
    for (const file of fresh) expect(code(file), file).not.toMatch(/:\s*any\b|\bas any\b|<any>/);
  });

  it("only the codes of architecture section 6 are produced by the register path", () => {
    const used = new Set<string>();
    for (const file of [
      "src/actions/auth.ts",
      "src/server/services/auth-service.ts",
      "src/server/auth/guards.ts",
    ]) {
      for (const match of code(file).matchAll(/["']([A-Z_]{6,})["']/g)) used.add(match[1] ?? "");
    }
    const known = new Set([
      "VALIDATION",
      "CONFLICT",
      "INTERNAL",
      "UNAUTHENTICATED",
      "EMAIL_UNVERIFIED",
      // NUT-97: the sign-up throttle (architecture section 6 lists it for the throttled actions).
      "RATE_LIMITED",
    ]);
    const providerCodes = new Set([
      "USER_ALREADY_EXISTS",
      "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
      "USERNAME_IS_ALREADY_TAKEN",
      "FAILED_TO_CREATE_USER",
      "FAILED_TO_CREATE_SESSION",
      "USER",
      "ADMIN",
    ]);
    // NUT-119 AC-2 (C55): a reason refines a code and is not one; each belongs to a known code.
    const reasons: readonly string[] = ERROR_REASONS;
    for (const reason of ERROR_REASONS) expect(known.has(REASON_CODE[reason]), reason).toBe(true);
    const unknown = [...used].filter(
      (name) => !known.has(name) && !providerCodes.has(name) && !reasons.includes(name),
    );
    expect(unknown).toEqual([]);
    expect([...used].filter((name) => reasons.includes(name))).toEqual(["UNDERAGE"]);
  });
});

describe("AC7-06 / AC10-16 Zod and the form are built the approved way", () => {
  it("the schema imports z from the config re-export, never the package", () => {
    for (const file of product) {
      if (file === "src/lib/zod-config.ts" || file === "src/lib/zod-surface.ts") continue;
      expect(code(file), file).not.toMatch(/from\s+["']zod(\/[\w-]+)*["']/);
    }
  });

  it("the form uses react-hook-form with the shared schema contract, Field components and setError", () => {
    const form =
      code("src/components/auth/register-form.tsx") +
      code("src/components/auth/use-register-form.ts") +
      // NUT-18 renamed the shared field to auth-text-field.tsx: both forms use it.
      code("src/components/auth/auth-text-field.tsx") +
      code("src/components/auth/password-field.tsx");
    expect(form).toMatch(/useForm</);
    expect(form).toMatch(/contracts\/auth/);
    expect(form).toMatch(/Controller/);
    expect(form).toMatch(/\bField\b[\s\S]*\bFieldLabel\b|\bFieldLabel\b[\s\S]*\bField\b/);
    expect(form).toMatch(/FieldError|FieldDescription/);
    expect(form).toMatch(/setError\(/);
    expect(form).toMatch(/aria-invalid/);
    expect(form).not.toMatch(/ui\/form["']/);
  });

  it("the action and the form read one schema file", () => {
    expect(code("src/actions/auth.ts")).toMatch(/@\/lib\/contracts\/auth/);
    // Round 1 (STD-01): the form's behaviour moved from register-form.tsx into its hook.
    expect(code("src/components/auth/use-register-form.ts")).toMatch(/@\/lib\/contracts\/auth/);
  });
});

describe("SEC-09 / NFR-10 hostile text and strings", () => {
  it("no component of the auth surface renders HTML from a string", () => {
    for (const file of product.filter((name) => /auth|app\/\(auth\)/.test(name))) {
      expect(code(file), file).not.toMatch(/dangerouslySetInnerHTML|innerHTML\s*=/);
    }
  });

  it("the register page picks its namespaces instead of shipping every message to the browser", () => {
    const page = code("src/app/(auth)/register/page.tsx") + code("src/app/(auth)/layout.tsx");
    expect(page).not.toMatch(
      /NextIntlClientProvider[^>]*messages=\{\s*await\s+getMessages\(\)\s*\}/,
    );
  });
});

describe("X-05 git hygiene of the story's own files", () => {
  const tracked = execFileSync("git", ["ls-files", "--eol"], { cwd: ROOT, encoding: "utf8" })
    .split("\n")
    .filter(Boolean);

  it("tracked text files are checked in with LF endings, and no env or build output is tracked", () => {
    const crlf = tracked.filter(
      (line) => /^i\/crlf/.test(line.trim()) && !/\.(docx|pdf|png|ico)\b/.test(line),
    );
    expect(crlf).toEqual([]);
    const forbidden = tracked.filter((line) =>
      /\s(\.env(\.local)?$|\.next\/|coverage\/|playwright\/\.auth\/|test-results\/)/.test(line),
    );
    expect(forbidden).toEqual([]);
  });
});
