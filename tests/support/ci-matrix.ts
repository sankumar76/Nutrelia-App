import { asArray, asRecord } from "./files";

// Reads the e2e job's matrix out of `.github/workflows/ci.yml` (NUT-114, PRF-02). The matrix is one
// `include` expression that picks a JSON list for a push to master and another for a pull request.
// Shared by the CI-shape tests so they parse it one way and validate it at run time.

export interface MatrixEntry {
  readonly browser: string;
  readonly shard: number;
  readonly shards: number;
}

export interface E2eMatrix {
  /** The list chosen on a push to master. */
  readonly push: ReadonlyArray<MatrixEntry>;
  /** The list chosen on a pull request. */
  readonly pullRequest: ReadonlyArray<MatrixEntry>;
}

/** The `${{ ... }}` expression of `strategy.matrix.include`, as written in the workflow. */
export function matrixExpression(e2eJob: Record<string, unknown>): string {
  const include = asRecord(asRecord(e2eJob["strategy"])["matrix"])["include"];
  if (typeof include !== "string") throw new Error("expected matrix.include to be an expression");
  return include;
}

/** Narrows one parsed matrix entry, or throws: no test casts unvalidated data (standards section 10). */
export function asEntry(value: unknown): MatrixEntry {
  const { browser, shard, shards } = asRecord(value);
  if (typeof browser !== "string" || typeof shard !== "number" || typeof shards !== "number") {
    throw new Error("expected a { browser, shard, shards } matrix entry");
  }
  return { browser, shard, shards };
}

/** Both lists of the e2e job's `include` expression: the first literal is the push list. */
export function matrixLists(e2eJob: Record<string, unknown>): E2eMatrix {
  const literals = [...matrixExpression(e2eJob).matchAll(/fromJSON\('(\[.*?\])'\)/gu)].map(
    (match) => match[1] ?? "[]",
  );
  const [push, pullRequest] = literals.map((literal) => asArray(JSON.parse(literal)).map(asEntry));
  if (literals.length !== 2 || push === undefined || pullRequest === undefined) {
    throw new Error("expected exactly two fromJSON lists in matrix.include");
  }
  return { push, pullRequest };
}

/** The browsers named in a list, sorted and without repeats. */
export function browsersOf(list: ReadonlyArray<MatrixEntry>): string[] {
  return [...new Set(list.map((entry) => entry.browser))].sort();
}
