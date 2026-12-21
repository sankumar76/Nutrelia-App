import { TEST_RATE_LIMIT_SECRET } from "./auth-secret";

// An in-memory stand-in for the `auth_attempt` repository, shared by the throttle unit tests
// (`src/server/services/throttle-*.test.ts`). The rules (insert-then-count, key order, window, the
// fixed refusal) are unit-tested against it; the real table is covered by the integration tests
// (tests/integration/rate-limit.test.ts). A test file mounts it with
// `vi.mock("@/server/repositories/auth-attempt-repository", async () => (await import(<this file>)).repositoryStub)`.

export interface Row {
  id: number;
  action: string;
  keyType: string;
  keyHash: string;
  success: boolean;
  attemptedAt: Date;
}

interface AttemptKey {
  action: string;
  keyType: string;
  keyHash: string;
}

/** The mutable state a test reads and sets; `resetStore` puts it back before each test. */
export const store = {
  rows: [] as Row[],
  nextId: 1,
  events: [] as string[],
  /** The `cap` argument of every count, in order (PRF-02). */
  caps: [] as number[],
  failInsert: false,
  failBookkeeping: false,
  /** When set, a count of this key type rejects (after its insert went through). */
  failCountOf: undefined as string | undefined,
  clock: 0,
  appEnv: "ci",
};

export function resetStore(clock: number): void {
  store.rows = [];
  store.nextId = 1;
  store.events = [];
  store.caps = [];
  store.failInsert = false;
  store.failBookkeeping = false;
  store.failCountOf = undefined;
  store.clock = clock;
  store.appEnv = "ci";
}

export const repositoryStub = {
  insertAttempt: (key: AttemptKey, success = false): Promise<number> => {
    if (store.failInsert) return Promise.reject(new Error("table missing"));
    const row = { ...key, id: store.nextId++, success, attemptedAt: new Date(store.clock) };
    store.rows.push(row);
    store.events.push(`insert:${key.keyType}`);
    return Promise.resolve(row.id);
  },
  countAttempts: (
    key: AttemptKey,
    since: Date,
    counts: "failures" | "all" | "successes",
    cap: number,
  ): Promise<number> => {
    store.events.push(`count:${key.keyType}`);
    store.caps.push(cap);
    if (store.failCountOf === key.keyType) return Promise.reject(new Error("connection lost"));
    const counted = store.rows.filter(
      (row) =>
        row.action === key.action &&
        row.keyType === key.keyType &&
        row.keyHash === key.keyHash &&
        row.attemptedAt > since &&
        (counts === "all" || (counts === "successes") === row.success),
    ).length;
    return Promise.resolve(Math.min(counted, cap));
  },
  markAttemptsSucceeded: (ids: number[]): Promise<void> => {
    for (const row of store.rows) if (ids.includes(row.id)) row.success = true;
    return Promise.resolve();
  },
  markAttemptsFailed: (ids: number[]): Promise<void> => {
    if (store.failBookkeeping) return Promise.reject(new Error("update failed"));
    for (const row of store.rows) if (ids.includes(row.id)) row.success = false;
    return Promise.resolve();
  },
  deleteAttemptsBefore: (cutoff: Date): Promise<number> => {
    const before = store.rows.length;
    store.rows = store.rows.filter((row) => row.attemptedAt >= cutoff);
    return Promise.resolve(before - store.rows.length);
  },
};

/** What `getEnv()` returns in these tests: the environment the store says, and the test HMAC key. */
export const envStub = (): { APP_ENV: string; RATE_LIMIT_HMAC_SECRET: string } => ({
  APP_ENV: store.appEnv,
  RATE_LIMIT_HMAC_SECRET: TEST_RATE_LIMIT_SECRET,
});
