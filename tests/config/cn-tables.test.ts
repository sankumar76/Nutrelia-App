import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildCnTables, CN_TABLES_PATH } from "../../scripts/build-cn-tables.ts";

// The staleness guard of the committed class-merge tables (architecture section 10, UI rule 2): a
// class added without `npm run cn:build` could merge wrongly, and only this comparison would say so.

// `.gitattributes` checks every text file out with LF, which is what the generator writes. The
// generator names the output file in its header, so the fresh copy keeps the committed file's name.
const textOf = (path: string): string => readFileSync(path, "utf8");

describe("the committed cn tables (#47)", () => {
  it("are what `npm run cn:build` writes from the current sources", async () => {
    const dir = mkdtempSync(join(tmpdir(), "cn-tables-"));
    try {
      const fresh = join(dir, basename(CN_TABLES_PATH));
      await buildCnTables(fresh);

      expect(textOf(fresh) === textOf(CN_TABLES_PATH), "run npm run cn:build").toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
