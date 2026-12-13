import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/** Every shipped source file under `directory` (recursive); skips the generated Prisma client. */
export function collectSourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return name === "generated" ? [] : collectSourceFiles(path);
    return /\.(?:ts|tsx|css|mdx|js|mjs)$/.test(name) ? [path] : [];
  });
}
