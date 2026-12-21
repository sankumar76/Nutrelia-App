import { createRequire } from "node:module";

// QA helper (NUT-97): records every SQL statement the services send to PostgreSQL, in one monotonic
// sequence together with the Argon2 operations and the log events a test pushes into it. The seam is
// `pg.Client.prototype.query`, one level below Prisma and the `@prisma/adapter-pg` driver, so it sees
// every statement whichever Prisma client sent it. The state lives on `globalThis`, because the auth
// harness calls `vi.resetModules()` and a module-level array would be a different one afterwards.

type QueryFunction = (this: unknown, ...args: unknown[]) => unknown;
interface PgModule {
  readonly Client: { readonly prototype: { query: QueryFunction } };
}

const nodeRequire = createRequire(import.meta.url);
const STATE_KEY = Symbol.for("qa.nut97.sql-recorder");

export type StatementKind =
  "INSERT" | "SELECT" | "UPDATE" | "DELETE" | "BEGIN" | "COMMIT" | "ROLLBACK" | "OTHER";

export interface RecordedStatement {
  readonly seq: number;
  readonly type: "sql";
  readonly kind: StatementKind;
  /** Table name without schema, e.g. `auth_attempt`, `app_user`; empty for BEGIN/COMMIT. */
  readonly table: string;
  readonly sql: string;
  readonly values: readonly unknown[];
  /** For an `auth_attempt` INSERT: column name to bound value. */
  readonly columns: Readonly<Record<string, unknown>>;
}

export interface RecordedEvent {
  readonly seq: number;
  readonly type: "event";
  readonly name: string;
}

export type LogEntry = RecordedStatement | RecordedEvent;

interface RecorderState {
  entries: LogEntry[];
  seq: number;
  active: boolean;
  original?: QueryFunction;
  /** Optional hook: return an Error to make the matching statement fail (fault injection). */
  failWhen?: ((statement: RecordedStatement) => Error | undefined) | undefined;
}

function state(): RecorderState {
  const holder = globalThis as unknown as Record<symbol, RecorderState | undefined>;
  holder[STATE_KEY] ??= { entries: [], seq: 0, active: false };
  return holder[STATE_KEY];
}

function classify(sql: string): { kind: StatementKind; table: string } {
  const text = sql.trim();
  const keyword = /^(INSERT|SELECT|UPDATE|DELETE|BEGIN|COMMIT|ROLLBACK)/i
    .exec(text)?.[1]
    ?.toUpperCase();
  const kind = (keyword ?? "OTHER") as StatementKind;
  const table = /"public"\."(\w+)"/.exec(text)?.[1] ?? "";
  return { kind, table };
}

/** Column name to bound value of an `INSERT INTO "public"."t" (cols) VALUES (...$n...)` statement. */
function insertColumns(sql: string, values: readonly unknown[]): Record<string, unknown> {
  const head = /^\s*INSERT INTO "public"\."\w+"\s*\(([^)]*)\)\s*VALUES(.*)$/is.exec(sql);
  if (head?.[1] === undefined || head[2] === undefined) return {};
  const names = head[1].split(",").map((part) => part.replaceAll('"', "").trim());
  const slots = [...head[2].matchAll(/\$(\d+)/g)].map((found) => Number(found[1]));
  const result: Record<string, unknown> = {};
  names.forEach((name, index) => {
    const slot = slots[index];
    if (slot !== undefined) result[name] = values[slot - 1];
  });
  return result;
}

function describe(args: readonly unknown[]): { sql: string; values: readonly unknown[] } {
  const first = args[0];
  if (typeof first === "string") {
    const second = args[1];
    return { sql: first, values: Array.isArray(second) ? (second as unknown[]) : [] };
  }
  const config = first as { text?: string; values?: unknown[] } | undefined;
  return { sql: config?.text ?? "", values: config?.values ?? [] };
}

/** Starts recording; call `stopSqlRecorder` in `afterEach`/`afterAll`. Clears earlier entries. */
export function startSqlRecorder(failWhen?: RecorderState["failWhen"]): void {
  const recorder = state();
  const pg = nodeRequire("pg") as PgModule;
  if (!recorder.active) {
    const original = pg.Client.prototype.query;
    recorder.original = original;
    pg.Client.prototype.query = function patched(this: unknown, ...args: unknown[]): unknown {
      const { sql, values } = describe(args);
      const { kind, table } = classify(sql);
      recorder.seq += 1;
      const statement: RecordedStatement = {
        seq: recorder.seq,
        type: "sql",
        kind,
        table,
        sql,
        values,
        columns: kind === "INSERT" ? insertColumns(sql, values) : {},
      };
      recorder.entries.push(statement);
      const fault = recorder.failWhen?.(statement);
      if (fault !== undefined) {
        // `pool.query` reaches the client with a callback; a direct `client.query` expects a promise.
        const callback = args.find(
          (argument): argument is (error: Error) => void => typeof argument === "function",
        );
        if (callback === undefined) return Promise.reject(fault);
        queueMicrotask(() => {
          callback(fault);
        });
        return undefined;
      }
      return original.apply(this, args);
    };
    recorder.active = true;
  }
  recorder.entries = [];
  recorder.failWhen = failWhen;
}

export function stopSqlRecorder(): void {
  const recorder = state();
  if (recorder.active && recorder.original !== undefined) {
    const pg = nodeRequire("pg") as PgModule;
    pg.Client.prototype.query = recorder.original;
  }
  recorder.active = false;
  recorder.failWhen = undefined;
}

/** Pushes a non-SQL event (an Argon2 call, a log line) into the same sequence. */
export function recordEvent(name: string): void {
  const recorder = state();
  recorder.seq += 1;
  recorder.entries.push({ seq: recorder.seq, type: "event", name });
}

export function clearRecording(): void {
  state().entries = [];
}

export function entries(): readonly LogEntry[] {
  return state().entries;
}

export function statements(): readonly RecordedStatement[] {
  return entries().filter((entry): entry is RecordedStatement => entry.type === "sql");
}

export function eventCount(name: string): number {
  return entries().filter((entry) => entry.type === "event" && entry.name === name).length;
}

/** A compact line per entry, e.g. `INSERT auth_attempt IP`, `SELECT app_user`, `argon2.hash`. */
export function trace(): string[] {
  return entries()
    .filter((entry) => entry.type === "event" || entry.kind !== "OTHER")
    .map((entry) => {
      if (entry.type === "event") return entry.name;
      if (entry.kind === "BEGIN" || entry.kind === "COMMIT" || entry.kind === "ROLLBACK")
        return entry.kind;
      const keyType = entry.columns["key_type"];
      const tag =
        entry.table === "auth_attempt" && typeof keyType === "string" ? ` ${keyType}` : "";
      const success =
        entry.kind === "INSERT" && entry.table === "auth_attempt"
          ? ` success=${String(entry.columns["success"])}`
          : "";
      return `${entry.kind} ${entry.table}${tag}${success}`;
    });
}

// A gate that holds every Argon2 call until released, to keep requests "in flight" (AC1-13, X-01 (g), AC12-08).
interface Gate {
  promise: Promise<void> | undefined;
  entered: number;
}
const GATE_KEY = Symbol.for("qa.nut97.argon-gate");
function gate(): Gate {
  const holder = globalThis as unknown as Record<symbol, Gate | undefined>;
  holder[GATE_KEY] ??= { promise: undefined, entered: 0 };
  return holder[GATE_KEY];
}

/** From now on every Argon2 call waits until `release()`. `entered()` is how many are waiting. */
export function holdArgon(): { release: () => void; entered: () => number } {
  const current = gate();
  current.entered = 0;
  let open: () => void = () => undefined;
  current.promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return {
    release: () => {
      current.promise = undefined;
      open();
    },
    entered: () => current.entered,
  };
}

/** Called by the Argon2 stand-in: waits while a gate is closed. */
export async function passArgonGate(): Promise<void> {
  const current = gate();
  const waiting = current.promise;
  if (waiting === undefined) return;
  current.entered += 1;
  await waiting;
}

/** Polls until `predicate` is true (a real wait on real work, not a fixed sleep). */
export async function until(
  predicate: () => boolean | Promise<boolean>,
  timeoutMs = 20_000,
): Promise<void> {
  const started = Date.now();
  while (!(await predicate())) {
    if (Date.now() - started > timeoutMs) throw new Error("timed out waiting for the condition");
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}
