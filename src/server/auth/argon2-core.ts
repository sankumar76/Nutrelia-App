import { hash, verify } from "@node-rs/argon2";

// The password hasher itself, free of `server-only` so the preview seed can run it under plain Node
// (architecture section 9.5; the same pattern as `src/server/config/env-schema.ts`). The app imports
// it through `./argon2`, which adds the `server-only` marker, so a client bundle still cannot.

/**
 * Argon2id at the OWASP minimum (ADR-002): 19 MiB of memory, 2 passes, 1 lane. `memoryCost` is in
 * KiB. The algorithm is the library default (Argon2id); the stored string says so
 * (`$argon2id$v=19$m=19456,t=2,p=1$...`) and a test asserts it. Each hash carries its own random
 * salt, so equal passwords give different strings.
 */
export const ARGON2_OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

/** Hashes a password for storage in `auth_account.password`. */
export function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

/**
 * Checks a password against a stored hash. A malformed hash (a corrupt row) is a failed check, never
 * an exception that could reveal the format. The parameters come from the stored string, so hashes
 * made with older settings still verify.
 */
export async function verifyPassword(storedHash: string, password: string): Promise<boolean> {
  try {
    return await verify(storedHash, password);
  } catch {
    return false;
  }
}
