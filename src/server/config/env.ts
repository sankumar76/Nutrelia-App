import "server-only";
import { z } from "zod";

export const APP_ENVS = ["local", "ci", "preview"] as const;
export const EMAIL_TRANSPORTS = ["outbox", "resend"] as const;

/**
 * Environment contract. Variables owned by later stories are optional here and become required
 * in the story that first uses them (e.g. the database URLs in STORY-01.02).
 */
const envSchema = z.object({
  APP_ENV: z.enum(APP_ENVS),
  EMAIL_TRANSPORT: z.enum(EMAIL_TRANSPORTS),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }).optional(),
  DATABASE_URL_UNPOOLED: z.url({ protocol: /^postgres(ql)?$/ }).optional(),
});

export type Env = Readonly<z.infer<typeof envSchema>>;

export type EnvSource = Readonly<Record<string, string | undefined>>;

/** Raised at boot when the environment is incomplete. Names variables, never their values. */
export class EnvValidationError extends Error {
  readonly variables: readonly string[];

  constructor(variables: readonly string[], missing: readonly string[]) {
    const detail = variables
      .map((name) => `${name} (${missing.includes(name) ? "missing" : "invalid"})`)
      .join(", ");
    super(`Invalid environment configuration: ${detail}. See .env.example for the expected names.`);
    this.name = "EnvValidationError";
    this.variables = variables;
  }
}

/**
 * Validates an environment source. Only variable names and a missing/invalid flag are reported,
 * because Zod messages and received values could echo secrets.
 */
export function parseEnv(source: EnvSource): Env {
  // An empty string (a copied but unfilled .env.example line) counts as missing.
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ""));
  const parsed = envSchema.safeParse(cleaned);
  if (parsed.success) return parsed.data;

  const names = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0] ?? "(root)")))];
  const missing = names.filter((name) => cleaned[name] === undefined);
  throw new EnvValidationError(names, missing);
}

let cached: Env | undefined;

/** Validated environment, evaluated once. Called at boot from `src/instrumentation.ts`. */
export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
