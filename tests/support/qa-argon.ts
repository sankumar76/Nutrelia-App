import { passArgonGate, recordEvent } from "./sql-recorder";

// QA stand-in for `src/server/auth/argon2` (NUT-97). It keeps the real module's two function
// signatures and records every call in the sequence of `sql-recorder`. By default the work is a
// cheap deterministic stand-in so that matrices of hundreds of attempts finish in seconds; with the
// environment variable `QA_REAL_ARGON=1` every call goes through the real Argon2id code instead
// (the spec files are run both ways, see the test report).

const PREFIX = "$qa-plain$";

export function qaArgonModule(actual: {
  hashPassword: (password: string) => Promise<string>;
  verifyPassword: (storedHash: string, password: string) => Promise<boolean>;
}): {
  hashPassword: (password: string) => Promise<string>;
  verifyPassword: (storedHash: string, password: string) => Promise<boolean>;
} {
  const real = process.env["QA_REAL_ARGON"] === "1";
  return {
    hashPassword: async (password: string) => {
      recordEvent("argon2.hash");
      await passArgonGate();
      return real ? actual.hashPassword(password) : `${PREFIX}${password}`;
    },
    verifyPassword: async (storedHash: string, password: string) => {
      recordEvent("argon2.verify");
      await passArgonGate();
      return real
        ? actual.verifyPassword(storedHash, password)
        : storedHash === `${PREFIX}${password}`;
    },
  };
}
