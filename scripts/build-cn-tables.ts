import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "cn/build";

// `npm run cn:build`: compiles the class-merge tables that `src/lib/utils.ts` builds `cn` from
// (architecture section 10, UI rule 2; #47). The tables hold only the class groups the app's markup
// uses, which keeps about 19 KiB (gzipped) of merge rules out of every route's first-load JavaScript.
// `tests/config/cn-tables.test.ts` fails when the committed file is not what this would write.

/** The committed tables, from the repository root. */
export const CN_TABLES_PATH = "src/lib/cn-tables.generated.ts";

/** Where class names are written. `src/lib` is left out, so the tables are not read as input. */
const CONTENT = ["src/app/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}"];

const ROOT = resolve(fileURLToPath(import.meta.url), "../..");

function cnVersion(): string {
  const manifest: unknown = JSON.parse(
    readFileSync(resolve(ROOT, "node_modules/cn/package.json"), "utf8"),
  );
  return String(Reflect.get(Object(manifest), "version"));
}

/** Compiles the tables into `out` (absolute, or from the repository root), with the header. */
export async function buildCnTables(out: string): Promise<void> {
  const { outPath, source } = await build({
    cwd: ROOT,
    content: CONTENT,
    css: "src/app/globals.css",
    config: "scripts/cn.config.mjs",
    out,
  });
  const header = `// Written by \`npm run cn:build\` with cn ${cnVersion()}. Run it again after adding a class.\n`;
  writeFileSync(outPath, `${header}${source}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await buildCnTables(CN_TABLES_PATH);
