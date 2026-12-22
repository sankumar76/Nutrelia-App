import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, readText } from "../support/files";

// QA-owned guard C44 (NUT-98 AC5-17, architecture section 5.3 point 5, Dev Context "C44 allow-list"):
// after NUT-98 no raw SQL remains in src/ or prisma/ except the two health probes. The D-025 (2)
// exception (d), the outbox retention DELETE, lapses with this story. A new raw statement must be
// justified by a new decision, not slipped in: add the file here in the same change as that decision.

/** The only production files that may run raw SQL (both are `SELECT 1`). */
const ALLOWED = ["prisma/seed/preview.ts", "src/server/health.ts"] as const;

const RAW_SQL =
  /\$(?:queryRaw|executeRaw|queryRawUnsafe|executeRawUnsafe)\b|\bPrisma\.(?:sql|raw|join)\b|\bsql`|::timestamptz|\bTRUNCATE\s+TABLE\b|\bDELETE\s+FROM\b/;

function walk(directory: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(join(ROOT, directory))) {
    const path = `${directory}/${entry}`;
    if (path.startsWith("src/generated") || path === "prisma/migrations") continue;
    if (statSync(join(ROOT, path)).isDirectory()) found.push(...walk(path));
    else if (/\.(ts|tsx|mts|cts)$/.test(path) && !/\.test\.(ts|tsx)$/.test(path)) found.push(path);
  }
  return found;
}

describe("C44 raw-SQL call-site allow-list (NUT-98 AC5-17)", () => {
  it("only the two health probes use raw SQL", () => {
    const users = [...walk("src"), ...walk("prisma")].filter((path) =>
      RAW_SQL.test(readText(path)),
    );
    expect(users.toSorted()).toEqual([...ALLOWED]);
  });

  it("the outbox repository is not on the list any more (exception (d) lapsed)", () => {
    expect(ALLOWED).not.toContain("src/server/repositories/email-outbox.ts");
    expect(RAW_SQL.test(readText("src/server/repositories/email-outbox.ts"))).toBe(false);
  });

  it("each allowed file still holds only `SELECT 1`", () => {
    for (const path of ALLOWED) {
      const text = readText(path);
      expect(text, path).toMatch(/\$queryRaw\(Prisma\.sql`SELECT 1`\)/);
      expect(text.match(/\$(?:queryRaw|executeRaw)\w*\(/g) ?? [], path).toHaveLength(1);
    }
  });

  // Sensitivity: the pattern must flag each raw-SQL spelling, or the guard above proves nothing.
  it.each([
    "db.$queryRaw(Prisma.sql`SELECT 1`)",
    "db.$executeRaw`DELETE FROM x`",
    "db.$query" + "RawUnsafe('select 1')",
    "db.$execute" + "RawUnsafe('x')",
    "const q = Prisma." + "raw('x')",
    "const q = sql`select 1`",
    "WHERE created_at < ${cutoff}::timestamptz",
    "TRUNCATE TABLE email_outbox",
    "DELETE FROM email_outbox",
  ])("the pattern flags %s", (source) => {
    expect(RAW_SQL.test(source)).toBe(true);
  });
  it.each([
    "db.emailOutbox.deleteMany({ where: { createdAt: { lt: cutoff } } })",
    "db.appUser.findMany()",
    "// a comment about the query builder",
  ])("the pattern leaves %s alone", (source) => {
    expect(RAW_SQL.test(source)).toBe(false);
  });
});
