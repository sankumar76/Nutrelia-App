import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { COMMANDS } from "./nfr/commands.ts";

// The helper of `.github/workflows/nfr.yml` (C51, GitHub #70; architecture section 7 "C51 measurement
// ruling"). Test tooling only: nothing here ships. `node scripts/nfr-lighthouse.ts <command> ...`;
// the commands are in `scripts/nfr/commands.ts`: config, mask, redact, probe, summary.

/** Runs one command and returns its exit code. An unknown command is an error that lists the known ones. */
export async function main(argv: readonly string[]): Promise<number> {
  const [name, ...args] = argv;
  const command = name === undefined ? undefined : COMMANDS[name];
  if (command === undefined) {
    throw new Error(`Unknown command: ${String(name)} (${Object.keys(COMMANDS).join(", ")})`);
  }
  return command(args);
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then(
    (code) => {
      process.exit(code);
    },
    (error: unknown) => {
      console.error(`nfr-lighthouse: ${error instanceof Error ? error.message : "failed"}`);
      process.exit(1);
    },
  );
}
