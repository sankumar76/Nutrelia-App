import { z } from "../../lib/zod-config.ts";
import { forbiddenSentryVariables } from "./sentry-env.ts";

// Pure and free of `server-only`, so `scripts/vercel-build.ts` can validate the same contract the
// runtime does (architecture section 9.2, rule 2). Everything that reads `process.env` lives in
// `env.ts`. Plain Node loads this file, so `z` comes from a relative `.ts` path (architecture section 8).

export const APP_ENVS = ["local", "ci", "preview"] as const;
export type AppEnv = (typeof APP_ENVS)[number];
export const EMAIL_TRANSPORTS = ["outbox", "resend"] as const;

const postgresUrl = z.url({ protocol: /^postgres(ql)?$/ });

/** Shortest accepted `BETTER_AUTH_SECRET`: 32 characters, as in the Better Auth guidance (256 bits as hex). */
export const MIN_AUTH_SECRET_LENGTH = 32;

/**
 * Longest `EMAIL_FROM` value: the 254-character address limit of RFC 5321 plus room for a display
 * name and the angle brackets (`Name <address>`). Not an SMTP limit itself; the address-only cap
 * for recipients is in `server/email/email-sender.ts`.
 */
const MAX_MAILBOX_LENGTH = 320;
/** Either a bare address or `Display Name <address>`; no angle brackets or CR/LF in the name. */
const SENDER_PATTERN = /^(?:[^<>\r\n]+<([^<>\s]+)>|([^<>\s]+))$/;

/**
 * `From` header value for the Resend adapter. The value is trimmed first, so the checked text is
 * the text that is used, and the shape check keeps CR/LF out of the header (header injection). It
 * deliberately says nothing about the provider's own rules.
 */
const senderAddress = z
  .string()
  .trim()
  .max(MAX_MAILBOX_LENGTH)
  .refine((value) => {
    const match = SENDER_PATTERN.exec(value);
    return z.email().safeParse(match?.[1] ?? match?.[2]).success;
  });

/**
 * Environment contract. Variables owned by later stories are not listed here and become required
 * in the story that first uses them.
 */
const envSchema = z.object({
  APP_ENV: z.enum(APP_ENVS),
  EMAIL_TRANSPORT: z.enum(EMAIL_TRANSPORTS),
  /** Pooled connection, used by the runtime client (src/server/db.ts). */
  DATABASE_URL: postgresUrl,
  /** Direct connection, used by migrations and the seed. Never by the runtime. */
  DATABASE_URL_UNPOOLED: postgresUrl,
  /** Signs and encrypts what Better Auth issues (STORY-02.01). Never logged or printed. */
  BETTER_AUTH_SECRET: z.string().min(MIN_AUTH_SECRET_LENGTH),
  // Set by Vercel on every deployment (host names without a scheme). They build the trusted origins
  // and the cookie scheme (src/server/auth/origins.ts); absent on a developer machine and in CI.
  VERCEL_URL: z.string().optional(),
  VERCEL_BRANCH_URL: z.string().optional(),
  VERCEL_PROJECT_PRODUCTION_URL: z.string().optional(),
  /**
   * Sentry project address (architecture section 8, S2). Optional: without it there is no `init`. An
   * https URL only. It is the one `SENTRY_*` name the app accepts; every other one is refused in
   * `parseEnv` (S6). Set by hand in Preview (H6b), never printed.
   */
  SENTRY_DSN: z.url({ protocol: /^https$/ }).optional(),
});

/**
 * Required only when `EMAIL_TRANSPORT=resend` (NUT-13 AC-7). No provider-specific prefix is
 * checked on the key: it is a secret, and only the provider can say whether it is valid. It is
 * trimmed, because a pasted trailing newline would otherwise reach the Authorization header.
 */
const resendSchema = z.object({
  RESEND_API_KEY: z.string().trim().min(1),
  EMAIL_FROM: senderAddress,
});

/** Variables whose blank value (spaces only) is reported as missing, like an empty one. */
const BLANK_IS_MISSING: ReadonlySet<string> = new Set(Object.keys(resendSchema.shape));

type BaseEnv = z.infer<typeof envSchema>;

/** Settings that only exist for one email transport; the others are ignored, not validated. */
export type EmailEnv =
  | { readonly EMAIL_TRANSPORT: "outbox" }
  | {
      readonly EMAIL_TRANSPORT: "resend";
      readonly RESEND_API_KEY: string;
      readonly EMAIL_FROM: string;
    };

export type Env = Readonly<Omit<BaseEnv, "EMAIL_TRANSPORT">> & EmailEnv;

export type EnvSource = Readonly<Record<string, string | undefined>>;

/** Raised when the environment is incomplete. Names variables, never their values. */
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

function isBlank(name: string, value: string): boolean {
  return value === "" || (BLANK_IS_MISSING.has(name) && value.trim() === "");
}

function issueNames(error: z.ZodError): string[] {
  return error.issues.map((issue) => String(issue.path[0] ?? "(root)"));
}

/**
 * Validates an environment source. Only variable names and a missing/invalid flag are reported,
 * because Zod messages and received values could echo secrets.
 */
export function parseEnv(source: EnvSource): Env {
  // S6 first: a refused name must stop the build or boot whatever else is wrong (tracing and Spotlight
  // have no off switch in `init`). It names the variables, never their values.
  const forbidden = forbiddenSentryVariables(source);
  if (forbidden.length > 0) throw new EnvValidationError(forbidden, []);

  // An empty string (a copied but unfilled .env.example line) counts as missing.
  const cleaned = Object.fromEntries(
    Object.entries(source).filter(([name, value]) => value !== undefined && !isBlank(name, value)),
  );
  const base = envSchema.safeParse(cleaned);
  // The sender settings are checked only for the transport that needs them (AC-7).
  const resend =
    cleaned["EMAIL_TRANSPORT"] === "resend" ? resendSchema.safeParse(cleaned) : undefined;

  if (!base.success || (resend !== undefined && !resend.success)) {
    const names = [
      ...new Set([
        ...(base.success ? [] : issueNames(base.error)),
        ...(resend === undefined || resend.success ? [] : issueNames(resend.error)),
      ]),
    ];
    const missing = names.filter((name) => cleaned[name] === undefined);
    throw new EnvValidationError(names, missing);
  }

  const { EMAIL_TRANSPORT, ...rest } = base.data;
  if (EMAIL_TRANSPORT === "outbox") return { ...rest, EMAIL_TRANSPORT };
  if (resend === undefined) throw new Error("Resend settings were not validated.");
  return { ...rest, EMAIL_TRANSPORT, ...resend.data };
}
