import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, readText } from "../../support/files";
import { stripCodeComments } from "../nut-14/source";

// NUT-15 source-level acceptance checks (levels A of the test cases). Rendered results are checked
// by the Playwright specs; these catch a rule that a source rule can hide.

function walk(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const full = join(directory, entry);
    if (entry === "node_modules" || entry === ".next") return [];
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}
const rel = (file: string): string => relative(ROOT, file).replaceAll("\\", "/");

const srcFiles = walk(join(ROOT, "src")).map(rel);
const productCode = srcFiles.filter(
  (file) => /\.(ts|tsx)$/.test(file) && !/\.test\.(ts|tsx)$/.test(file),
);
const shellFiles = productCode.filter(
  (file) =>
    file.startsWith("src/components/app-shell/") ||
    file.startsWith("src/app/(app)/") ||
    file === "src/app/layout.tsx",
);
const code = (file: string): string => stripCodeComments(readText(file));

describe("AC3-02 the layout is chosen by CSS, not by JavaScript", () => {
  it("no shell file decides visibility with matchMedia, innerWidth, a resize listener or useIsMobile", () => {
    for (const file of shellFiles) {
      const text = code(file);
      expect(text, file).not.toMatch(
        /matchMedia|innerWidth|addEventListener\(\s*["']resize|useIsMobile/,
      );
    }
  });
});

describe("AC7-08 no hidden shortcut and no drag rail (UX 0.9 OQ-7)", () => {
  it("the shell and the generated sidebar hold no keydown listener and no rail", () => {
    for (const file of [...shellFiles, "src/components/ui/sidebar.tsx"]) {
      const text = code(file);
      expect(text, file).not.toMatch(/addEventListener\(\s*["']keydown/);
    }
    for (const file of shellFiles) expect(code(file), file).not.toMatch(/SidebarRail/);
  });
});

describe("AC8-03 the banner is decided at run time on the server", () => {
  it("has no NEXT_PUBLIC_ variable and reads APP_ENV only through env.ts", () => {
    for (const file of productCode) {
      // The Sentry env check names the `NEXT_PUBLIC_SENTRY_` prefix only to refuse it (S6, NUT-116): that
      // one string is removed from that one file, and any other `NEXT_PUBLIC_` there still fails.
      const text =
        file === "src/server/config/sentry-env.ts"
          ? code(file).replaceAll('"NEXT_PUBLIC_SENTRY_"', "")
          : code(file);
      expect(text, file).not.toMatch(/NEXT_PUBLIC_/);
      if (file !== "src/server/config/env.ts" && file !== "src/server/config/env-schema.ts") {
        expect(code(file), file).not.toMatch(/process\.env\.APP_ENV|process\.env\[["']APP_ENV/);
      }
    }
    const banner = code("src/components/app-shell/preview-banner.tsx");
    expect(banner).not.toMatch(/["']use client["']/);
    expect(banner).toMatch(/getEnv\(\)/);
  });
});

describe("AC4-21 Server Components by default", () => {
  it("only the allowed helpers and error.tsx are client components", () => {
    const clients = productCode
      .filter((file) => /^\s*["']use client["']/m.test(readText(file)))
      .filter(
        (file) =>
          !file.startsWith("src/components/ui/") &&
          !file.startsWith("src/components/dev/") &&
          !file.startsWith("src/components/common/") &&
          // The register form (NUT-17) is a feature folder of its own, not part of the shell.
          !file.startsWith("src/components/auth/"),
      );
    // Collapse control, active-link detection, route focus, the tooltip wrapper if any, error pages
    // (`global-error.tsx` must be a client component, NUT-153 AC-8).
    const allowed =
      /menu-toggle|side-nav-link|bottom-bar-tab|route-focus|app-sidebar|src\/app\/(global-)?error\.tsx/;
    for (const file of clients) expect(file, `${file} is a client component`).toMatch(allowed);
    expect(clients).toContain("src/app/error.tsx");
  });
  it("the page and layout files carry no use client", () => {
    for (const file of [
      "src/app/(app)/layout.tsx",
      "src/app/(app)/diary/page.tsx",
      "src/app/(app)/diary/[date]/page.tsx",
      "src/app/layout.tsx",
      "src/app/page.tsx",
    ]) {
      expect(readText(file), file).not.toMatch(/^\s*["']use client["']/m);
    }
  });
});

describe("AC4-18 the Diary route does not touch the database", () => {
  it("no route or shell file imports server/db or a repository", () => {
    for (const file of shellFiles.concat(
      productCode.filter((f) => f.startsWith("src/app/") && !f.startsWith("src/app/api/")),
    )) {
      expect(code(file), file).not.toMatch(/@\/server\/db|@\/server\/health|prisma/i);
    }
  });
});

describe("AC4-10 / AC4-08 redirects and dates", () => {
  it("next.config.ts has no redirects() entry (a config redirect skips the security headers)", () => {
    expect(code("next.config.ts")).not.toMatch(/redirects\s*\(/);
  });
  it("the literal Asia/Kolkata lives only in src/config/app.ts", () => {
    for (const file of productCode) {
      if (file === "src/config/app.ts") continue;
      expect(code(file), file).not.toContain("Asia/Kolkata");
    }
  });
  it("no UTC date slice, timezone offset or locale-less date formatting is used for a day", () => {
    for (const file of productCode) {
      const text = code(file);
      expect(text, file).not.toMatch(
        /toISOString\(\)\.slice\(0,\s*10\)|getTimezoneOffset|toLocaleDateString\(\s*\)/,
      );
    }
  });
  it("src/lib/dates.ts imports nothing from the app", () => {
    expect(code("src/lib/dates.ts")).not.toMatch(/^import /m);
  });
});

describe("AC10-05 no viewport-unit width trap", () => {
  it("the shell uses no 100vw / w-screen (a classic scrollbar would scroll sideways)", () => {
    for (const file of [...shellFiles, "src/components/ui/sidebar.tsx", "src/app/globals.css"]) {
      expect(readText(file), file).not.toMatch(/\bw-screen\b|\bmin-w-screen\b|100vw/);
    }
  });
});

describe("G-04 / G-06 no Checkbox in a production form, no Toaster in the root layout", () => {
  it("no Checkbox is used in product code outside dev/", () => {
    for (const file of productCode.filter(
      (f) => !f.startsWith("src/components/ui/") && !f.includes("/dev/"),
    )) {
      expect(code(file), file).not.toMatch(/<Checkbox\b/);
    }
  });
  it("the root layout neither mounts nor imports the Toaster", () => {
    const layout = code("src/app/layout.tsx");
    expect(layout).not.toMatch(/ui\/sonner|<Toaster/);
  });
  it("no product screen raises a toast (DEF-005 / C29 is not entered silently)", () => {
    for (const file of productCode.filter(
      (f) => f.startsWith("src/app/") && !f.startsWith("src/app/dev/"),
    )) {
      expect(code(file), file).not.toMatch(/\btoast\(/);
    }
  });
});

describe("X-09 the placeholder user is gone (NUT-17 replaced it with the signed-in user)", () => {
  it("no product code imports placeholder-user and the file no longer exists", () => {
    const importers = productCode.filter((file) => /placeholder-user/.test(code(file)));
    expect(importers).toEqual([]);
    expect(srcFiles).not.toContain("src/components/app-shell/placeholder-user.ts");
  });
});

describe("X-10 structure", () => {
  it("shell files are kebab-case", () => {
    for (const file of shellFiles) {
      expect(file.split("/").pop(), file).toMatch(
        /^(?:[a-z0-9]+(?:-[a-z0-9]+)*|\[[a-z]+\]|layout|page|error|not-found)\.(ts|tsx)$/,
      );
    }
  });
  it("src/lib/dates.ts and the initials helper each have a test file next to them", () => {
    expect(srcFiles).toContain("src/lib/dates.test.ts");
    expect(srcFiles).toContain("src/lib/text/initials.test.ts");
  });
});
