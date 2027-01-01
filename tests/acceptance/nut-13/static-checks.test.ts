import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ROOT, filesUnder, readJson, readText } from "../../support/files";

// NUT-13 QA acceptance, source and configuration checks (design AC1-03, AC1-06, AC1-12, AC2-06,
// AC2-07, AC4-16, AC4-18..AC4-20, AC5-10, AC7-10, AC8-09, X-04..X-06, X-10). They read tracked
// files only, so they run the same locally and in CI.

const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8" })
  .split("\0")
  .filter((path) => path !== "" && existsSync(`${ROOT}/${path}`));
const textFiles = tracked.filter(
  (path) =>
    /\.(ts|tsx|mjs|json|ya?ml|md|prisma|sql|example|css)$/.test(path) ||
    path.endsWith(".env.example"),
);
const isTest = (path: string): boolean =>
  /\.test\.tsx?$/.test(path) || path.startsWith("tests/") || path.startsWith("e2e/");
const emailSources = filesUnder("src/server/email").filter((p) => !isTest(p));
const withoutComments = (text: string): string =>
  text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

describe("AC1-03 migration and schema", () => {
  const folders = readdirSync(`${ROOT}/prisma/migrations`, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  const created = folders.filter((name) => name.endsWith("_create_email_outbox"));

  it("adds exactly one new migration after the pg_trgm one, which is byte-identical to its pin", () => {
    expect(created).toHaveLength(1);
    expect(folders.indexOf(created[0] ?? "")).toBeGreaterThan(
      folders.findIndex((n) => n.endsWith("_enable_pg_trgm")),
    );
    const first = folders.find((n) => n.endsWith("_enable_pg_trgm")) ?? "";
    const sha = createHash("sha256")
      .update(readText(`prisma/migrations/${first}/migration.sql`), "utf8")
      .digest("hex");
    // The same pin the NUT-12 acceptance test uses: a QA-side duplicate so an edit cannot hide.
    expect(sha).toBe("278bdf3a495a259ef0fb8a4a143dc13d9e4beb78996275789f413309e6706fda");
  });

  it("is expand-only: CREATE TABLE and CREATE INDEX, nothing destructive, timestamptz, no default now() in UTC-less type", () => {
    const sql = readText(`prisma/migrations/${created[0] ?? ""}/migration.sql`);
    const statements = sql
      .replace(/--.*$/gm, "")
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean);
    expect(statements.length).toBeGreaterThanOrEqual(2);
    for (const statement of statements) expect(statement).toMatch(/^CREATE (TABLE|INDEX)\b/);
    expect(sql).not.toMatch(/\b(DROP|ALTER|TRUNCATE|DELETE|UPDATE)\b/i);
    expect(sql).toMatch(/"created_at" TIMESTAMPTZ\(3\) NOT NULL DEFAULT CURRENT_TIMESTAMP/);
    for (const column of ["to_address", "subject", "body_text"]) {
      expect(sql).toMatch(new RegExp(`"${column}" TEXT NOT NULL`));
    }
    expect(sql).toMatch(/PRIMARY KEY/);
    expect(sql).toMatch(/INDEX "[^"]+" ON "email_outbox"\("created_at" DESC/);
  });

  it("the Prisma model maps to email_outbox with a timestamptz column", () => {
    const schema = readText("prisma/schema.prisma");
    const model = /model EmailOutbox \{[\s\S]*?\n\}/.exec(schema)?.[0] ?? "";
    expect(model).not.toBe("");
    expect(model).toContain('@@map("email_outbox")');
    expect(model).toMatch(/createdAt\s+DateTime[^\n]*@db\.Timestamptz/);
  });
});

describe("AC1-06 / AC1-12 / X-05 hygiene of the email code", () => {
  it("no unsafe raw SQL anywhere in src, prisma, scripts, tests (coding standards section 10)", () => {
    const offenders = textFiles.filter(
      (p) =>
        /^(src|prisma|scripts|tests)\//.test(p) &&
        !p.endsWith("static-checks.test.ts") &&
        /\$(query|execute)RawUnsafe/.test(readText(p)),
    );
    expect(offenders).toEqual([]);
  });

  it("every non-test file in src/server/email, the repository and the services imports server-only first", () => {
    const files = [
      ...emailSources,
      "src/server/repositories/email-outbox.ts",
      "src/server/services/email.ts",
      "src/server/services/outbox.ts",
    ];
    expect(files.length).toBeGreaterThanOrEqual(8);
    for (const file of files)
      expect(readText(file).trimStart(), file).toMatch(/^import "server-only";/);
  });

  // NUT-116 (AC-1 (b)): the email adapters log through `logError`/`logWarn` (one JSON line, fixed fields), so
  // those calls are scanned like the console calls they replaced.
  it("console and log calls in the email code, repository and page carry static text only (no address, subject or body)", () => {
    const files = [
      ...emailSources,
      "src/server/repositories/email-outbox.ts",
      "src/server/services/email.ts",
      "src/app/dev/outbox/page.tsx",
      "src/components/dev/outbox-table.tsx",
      "src/components/dev/outbox-message-body.tsx",
    ];
    const calls: string[] = [];
    for (const file of files) {
      for (const match of withoutComments(readText(file)).matchAll(
        /(?:console\.\w+|log(?:Error|Warn))\(([^;]*)\)/g,
      ))
        calls.push(`${file}: ${(match[1] ?? "").replaceAll("${String(outcome.status)}", "")}`);
    }
    expect(calls.length).toBeGreaterThan(0); // the scan is not vacuous
    for (const call of calls) {
      expect(call).not.toMatch(
        /\b(message|to|subject|text|body|error|err|e|address)\b\s*[,)\]}]|\$\{/,
      );
    }
  });

  it("recipient data names appear only in the schema, repository, services, email code, page components", () => {
    const allowed =
      /^(prisma\/|src\/server\/(email|repositories|services)\/|src\/components\/dev\/|src\/app\/dev\/outbox\/|src\/generated\/|tests\/|e2e\/|docs\/|src\/.*\.test\.tsx?$)/;
    const offenders = textFiles.filter(
      (p) =>
        p.startsWith("src/") &&
        !allowed.test(p) &&
        /\b(toAddress|to_address|bodyText)\b/.test(readText(p)),
    );
    expect(offenders).toEqual([]);
  });

  it("the page reads data through the service, not the repository or the client", () => {
    const page = readText("src/app/dev/outbox/page.tsx");
    expect(page).not.toMatch(/server\/repositories|getDb|@\/generated/);
    expect(page).toMatch(/server\/services\/outbox/);
  });

  it("AC4-06 no dangerouslySetInnerHTML in the page, its components or the link splitter", () => {
    for (const file of [
      "src/app/dev/outbox/page.tsx",
      "src/components/dev/outbox-table.tsx",
      "src/components/dev/outbox-message-body.tsx",
      "src/lib/linkify.ts",
      "src/components/ui/table.tsx",
    ]) {
      expect(readText(file), file).not.toMatch(/dangerouslySetInnerHTML|innerHTML/);
    }
  });
});

describe("AC2-06 / AC2-07 dependency and secret hygiene", () => {
  it("resend is a 6.x exact-pinned runtime dependency, imported only by the Resend adapter", () => {
    const manifest = readJson("package.json");
    const dependencies = manifest["dependencies"] as Record<string, string>;
    const dev = manifest["devDependencies"] as Record<string, string>;
    expect(dependencies["resend"]).toMatch(/^6\.\d+\.\d+$/);
    expect(dev["resend"]).toBeUndefined();
    const importers = tracked.filter(
      (p) =>
        /\.(ts|tsx)$/.test(p) &&
        !isTest(p) &&
        !p.startsWith("src/generated/") &&
        /from "resend"|import\("resend"\)|require\("resend"\)/.test(readText(p)),
    );
    expect(importers).toEqual(["src/server/email/resend-adapter.ts"]);
  });

  it("no key-shaped value in any tracked file (provider prefix plus 20 or more characters)", () => {
    const keyShape = /\bre_[A-Za-z0-9]{20,}\b/;
    const offenders = textFiles.filter(
      (p) =>
        p !== "package-lock.json" &&
        !p.endsWith("static-checks.test.ts") &&
        keyShape.test(readText(p)),
    );
    expect(offenders).toEqual([]);
  });

  it("CI, Playwright and Vitest fixtures keep the outbox transport and set no Resend variable", () => {
    for (const file of [".github/workflows/ci.yml", "playwright.config.ts", "vitest.config.ts"]) {
      const text = readText(file);
      expect(text, file).not.toMatch(/RESEND_API_KEY|EMAIL_FROM/);
    }
    expect(readText("playwright.config.ts")).toMatch(/EMAIL_TRANSPORT"\] \?\? "outbox"/);
    expect(readText(".github/workflows/ci.yml")).toMatch(/EMAIL_TRANSPORT: outbox/);
  });

  it("AC7-10 the Resend settings are server-only: no NEXT_PUBLIC name and no use in a client file", () => {
    expect(
      textFiles.filter(
        (p) =>
          /NEXT_PUBLIC_(RESEND|EMAIL)/.test(readText(p)) && !p.endsWith("static-checks.test.ts"),
      ),
    ).toEqual([]);
    const clients = tracked.filter(
      (p) => /^src\/.*\.tsx?$/.test(p) && /^\s*["']use client["']/.test(readText(p)),
    );
    for (const file of clients)
      expect(readText(file), file).not.toMatch(/RESEND_API_KEY|EMAIL_FROM|server\/email/);
  });
});

describe("AC4-16 / AC4-19 / AC4-20 table and route conventions", () => {
  it("src/components/ui/table.tsx is the shadcn table: data-slot, cn, tokens only, no hex", () => {
    const table = readText("src/components/ui/table.tsx");
    expect(table).toMatch(/data-slot="table"/);
    expect(table).toMatch(/import \{ cn \} from "@\/lib\/utils"/);
    expect(table).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    for (const part of [
      "TableCaption",
      "TableHead",
      "TableHeader",
      "TableBody",
      "TableRow",
      "TableCell",
    ])
      expect(table).toContain(part);
  });

  it("the table is imported only by the outbox page components, never by a product route", () => {
    const importers = tracked.filter(
      (p) =>
        /^src\/.*\.tsx?$/.test(p) &&
        p !== "src/components/ui/table.tsx" &&
        /components\/ui\/table"/.test(readText(p)),
    );
    expect(importers.sort()).toEqual(["src/components/dev/outbox-table.tsx"]);
  });

  it("the outbox table has a caption and column header cells scoped col", () => {
    const table = readText("src/components/dev/outbox-table.tsx");
    expect(table).toContain("<TableCaption");
    expect((table.match(/<TableHead scope=/g) ?? []).length).toBe(4);
  });

  it("the route carries the comment that it exists only for outbox and preview, and sets noindex", () => {
    const page = readText("src/app/dev/outbox/page.tsx");
    expect(page).toMatch(
      /\/\/ This route exists only for EMAIL_TRANSPORT=outbox and APP_ENV=preview/,
    );
    expect(page).toMatch(/robots: \{ index: false, follow: false \}/);
  });
});

describe("AC5-10 not discoverable, AC8-09 not wired", () => {
  it("only the test-mailbox note links to /dev/outbox, and no sitemap or robots route advertises it", () => {
    const linking = tracked.filter(
      (p) =>
        /^src\/.*\.(ts|tsx)$/.test(p) &&
        !isTest(p) &&
        p !== "src/app/dev/outbox/page.tsx" &&
        // NUT-153 AC-9: the proxy's closed-page list names the path to answer 404; it links nowhere.
        p !== "src/server/security/closed-pages.ts" &&
        /["'`]\/dev\/outbox/.test(withoutComments(readText(p))),
    );
    // NUT-117, product owner ruling (consistency report 8.30): the test-mailbox note is the one file
    // that may link to the mailbox, shown only while the outbox transport is active. The exact list
    // fails for a second file and for a stale exemption. A new linking file needs a new ruling.
    expect(linking).toEqual(["src/components/auth/test-mailbox-note.tsx"]);
    expect(tracked.filter((p) => /^src\/app\/(sitemap|robots)\./.test(p))).toEqual([]);
    expect(
      tracked.filter((p) => /^public\/(robots\.txt|sitemap)/.test(p) && /outbox/.test(readText(p))),
    ).toEqual([]);
  });

  // NUT-117: `next/link` would prefetch the gated page from every screen that shows the note.
  it("the test-mailbox note links with a plain anchor, never next/link", () => {
    const note = withoutComments(readText("src/components/auth/test-mailbox-note.tsx"));
    expect(note).not.toContain("next/link");
    expect(note).toMatch(/<a\s+href=\{MAILBOX_PATH\}/);
  });

  // NUT-98 AC-5 (C42) contract change: the retention delete was unwired (no caller, a daily job was the
  // plan, AC8-09). It now runs on every write, so the one caller is the outbox store in the email
  // service. Still no cron route and no cron entry, and still exactly one caller.
  it("no cron route and no cron entry, and the retention function has one caller outside tests: the write path", () => {
    expect(tracked.filter((p) => p.startsWith("src/app/api/cron"))).toEqual([]);
    expect(readJson("vercel.json")).toEqual({ regions: ["sin1"] });
    const callers = tracked.filter(
      (p) =>
        /^(src|scripts|prisma)\//.test(p) &&
        !isTest(p) &&
        p !== "src/server/repositories/email-outbox.ts" &&
        /deleteOutboxOlderThan/.test(readText(p)),
    );
    expect(callers).toEqual(["src/server/services/email.ts"]);
  });

  it("X-04 seed and fixtures do not insert outbox rows", () => {
    const seeding = tracked.filter(
      (p) =>
        /^(prisma\/seed|tests\/(fixtures|factories))/.test(p) &&
        /emailOutbox|email_outbox/.test(readText(p)),
    );
    expect(seeding).toEqual([]);
  });
});
