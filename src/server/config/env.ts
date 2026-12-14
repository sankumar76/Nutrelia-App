import "server-only";
import { parseEnv, type Env } from "./env-schema";

export { APP_ENVS, EMAIL_TRANSPORTS, EnvValidationError, parseEnv } from "./env-schema";
export type { EmailEnv, Env, EnvSource } from "./env-schema";

let cached: Env | undefined;

/** Validated environment, evaluated once. Called at boot from `src/instrumentation.ts`. */
export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
