import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ROOT, createDatabase, runPrisma, type TestDatabase } from "./setup";

// AC-2: the CI drift check is `npm run db:drift`, i.e. `prisma migrate diff --exit-code`.
// Exit codes: 0 no difference, 2 a difference, 1 an error. The negative case must prove 2, or a
// broken command would "fail" for the wrong reason and also fail on a clean tree.
const SCHEMA = resolve(ROOT, "prisma", "schema.prisma");

describe("AC-2: migration drift check", () => {
  let shadow: TestDatabase;
  let scratch: string;

  beforeAll(async () => {
    shadow = await createDatabase();
    scratch = mkdtempSync(join(tmpdir(), "nutrelia-drift-"));
  });
  afterAll(async () => {
    rmSync(scratch, { recursive: true, force: true });
    await shadow.drop();
  });

  function diff(schemaPath: string) {
    return runPrisma(
      [
        "migrate",
        "diff",
        "--from-migrations",
        "prisma/migrations",
        "--to-schema",
        schemaPath,
        "--exit-code",
      ],
      { SHADOW_DATABASE_URL: shadow.url },
    );
  }

  it("AC-2 reports no drift for the committed schema and migrations (exit 0)", () => {
    const result = diff(SCHEMA);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("No difference detected");
  });

  it("AC-2 (negative) a schema change without a migration is drift (exit 2, not a command error)", () => {
    const changed = join(scratch, "schema.prisma");
    writeFileSync(
      changed,
      `${readFileSync(SCHEMA, "utf8")}\nmodel DriftProbe {\n  id Int @id\n}\n`,
    );
    const result = diff(changed);
    expect(result.status, result.stderr).toBe(2);
    expect(result.stdout).toContain("DriftProbe");
  });

  it("AC-2 the npm script the workflow runs keeps --exit-code", () => {
    const scripts = (
      JSON.parse(readFileSync(resolve(ROOT, "package.json"), "utf8")) as {
        scripts: Record<string, string>;
      }
    ).scripts;
    expect(scripts["db:drift"]).toContain("--exit-code");
    expect(scripts["db:drift"]).toContain("--from-migrations prisma/migrations");
  });
});
