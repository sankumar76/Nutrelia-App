import { execFileSync } from "node:child_process";
import { ROOT, asArray, asRecord } from "../../support/files";

// The file readers live in tests/support/files.ts, shared by every test that inspects the repository.
export { ROOT, asArray, asRecord, readJson, readText, readYaml } from "../../support/files";

/** Runs git in the repository and returns trimmed stdout. */
export function git(...args: string[]): string {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
}

/** All step objects of a workflow job. */
export function stepsOf(workflow: Record<string, unknown>, job: string): Record<string, unknown>[] {
  const jobs = asRecord(workflow["jobs"]);
  return asArray(asRecord(jobs[job])["steps"]).map(asRecord);
}
