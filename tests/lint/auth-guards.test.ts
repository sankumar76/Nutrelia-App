import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT } from "../support/files";

// Structural rules of STORY-02.01 that no unit test of one function can prove. They read the source
// tree, so a file added later by another story is covered without editing this test.

function filesUnder(folder: string, extension: RegExp): string[] {
  const start = join(ROOT, folder);
  if (!existsSync(start)) return [];
  const found: string[] = [];
  const walk = (current: string): void => {
    for (const name of readdirSync(current)) {
      const path = join(current, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (extension.test(name) && !/\.test\.tsx?$/.test(name)) found.push(path);
    }
  };
  walk(start);
  return found;
}

const rel = (path: string): string => relative(ROOT, path).replaceAll("\\", "/");
const text = (path: string): string => readFileSync(path, "utf8");

describe("no authentication HTTP endpoint (NUT-17, ADR-002)", () => {
  it("has no route handler under src/app/api/auth", () => {
    expect(existsSync(join(ROOT, "src", "app", "api", "auth"))).toBe(false);
  });

  it("mounts no Better Auth handler anywhere", () => {
    const mounts = [...filesUnder("src", /\.tsx?$/), ...filesUnder("scripts", /\.ts$/)].filter(
      (file) => /toNextJsHandler|auth\.handler\b/.test(text(file)),
    );
    expect(mounts.map(rel)).toEqual([]);
  });

  it("calls Better Auth through `auth.api` on the server only: the client SDK is not imported", () => {
    const clients = filesUnder("src", /\.tsx?$/).filter((file) =>
      /better-auth\/(react|client|vue|svelte|solid)/.test(text(file)),
    );
    expect(clients.map(rel)).toEqual([]);
  });
});

describe("the register UI (UX section 4.4)", () => {
  const uiFiles = [
    ...filesUnder(join("src", "app", "(auth)"), /\.tsx?$/),
    ...filesUnder(join("src", "components", "auth"), /\.tsx?$/),
  ];

  it("finds the files it is meant to check", () => {
    expect(uiFiles.length).toBeGreaterThan(3);
  });

  it("uses no toast and no console in a production form", () => {
    const offenders = uiFiles.filter((file) => /ui\/sonner|toast\(|console\./.test(text(file)));
    expect(offenders.map(rel)).toEqual([]);
  });

  // The consent of NUT-119 is the first tick box (C30); a later one reuses this component.
  it("takes its one tick box from the shared sign-up component", () => {
    const tickBoxes = uiFiles.filter((file) =>
      /ui\/checkbox|<Checkbox|type="checkbox"/.test(text(file)),
    );
    expect(tickBoxes.map(rel)).toEqual(["src/components/auth/auth-checkbox-field.tsx"]);
  });
});

describe("deny by default under (app) (NUT-15 review SEC-04)", () => {
  const pages = filesUnder(join("src", "app", "(app)"), /^page\.tsx?$/);

  it("finds the Diary pages", () => {
    expect(pages.map(rel)).toEqual(
      expect.arrayContaining([
        "src/app/(app)/diary/page.tsx",
        "src/app/(app)/diary/[date]/page.tsx",
      ]),
    );
  });

  it("makes every page under (app) call requireUser() before anything else in its default export", () => {
    const missing = pages.filter(
      (file) =>
        !/export default async function[\s\S]*?\{\s*(\/\/[^\n]*\n\s*)*await requireUser\(\)/.test(
          text(file),
        ),
    );
    expect(missing.map(rel)).toEqual([]);
  });

  it("makes the (app) layout require a user", () => {
    expect(text(join(ROOT, "src", "app", "(app)", "layout.tsx"))).toMatch(/await requireUser\(\)/);
  });

  it("keeps no placeholder user in the shell", () => {
    expect(existsSync(join(ROOT, "src", "components", "app-shell", "placeholder-user.ts"))).toBe(
      false,
    );
    const users = filesUnder("src", /\.tsx?$/).filter((file) =>
      /PLACEHOLDER_USER|demo_tester/.test(text(file)),
    );
    expect(users.map(rel)).toEqual([]);
  });
});

describe("no authentication redirect in next.config.ts (architecture C20)", () => {
  it("does not use redirects() for the login redirect", () => {
    expect(text(join(ROOT, "next.config.ts"))).not.toMatch(/redirects\s*[:(]/);
  });
});
