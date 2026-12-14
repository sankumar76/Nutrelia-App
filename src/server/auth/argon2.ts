import "server-only";

// The app's way in to the password hasher (ADR-002). The code lives in `argon2-core.ts`, which the
// preview seed also uses; Better Auth's `hash` and `verify` hooks and the login service call it
// from here, so a test can count every Argon2 operation by spying on this one module (NUT-18 AC-3).
export { ARGON2_OPTIONS, hashPassword, verifyPassword } from "./argon2-core.ts";
