import { z } from "../../lib/zod-config.ts";
import { isHostedEnv, isVercelDeployment, MIN_DEV_PAGES_KEY_LENGTH } from "./dev-pages-config.ts";
import { forbiddenSentryVariables } from "./sentry-env.ts";

export {
  devPagesGateConfig,
  isHostedEnv,
  isVercelDeployment,
  MIN_DEV_PAGES_KEY_LENGTH,
} from "./dev-pages-config.ts";

// Pure and free of `server-only`, so `scripts/vercel-build.ts` can validate the same contract the
// runtime does (architecture section 9.2, rule 2). Everything that reads `process.env` lives in
// `env.ts`. Plain Node loads this file, so `z` comes from a relative `.ts` path (architecture section 8).

export const APP_ENVS = ["local", "ci", "preview"] as const;
export type AppEnv = (typeof APP_ENVS)[number];
export const EMAIL_TRANSPORTS = ["outbox", "resend"] as const;

const postgresUrl = z.url({ protocol: /^postgres(ql)?$/ });

/**
 * Shortest accepted `BETTER_AUTH_SECRET` and `RATE_LIMIT_HMAC_SECRET`: 32 characters, as in the
 * Better Auth guidance (256 bits as hex).
 */
export const MIN_AUTH_SECRET_LENGTH = 32;

/**
 * Fewest different characters in a secret: refuses "aaaa..." and a repeated short word, which pass
 * a length check but are no key. A random 32-digit hex string has about 14 different characters.
 */
const MIN_DISTINCT_SECRET_CHARACTERS = 8;

/**
 * True for a secret that is long once surrounding spaces are removed and has enough different
 * characters (NUT-97 SEC-02). It only says yes or no: the issue names the variable, never the value.
 */
function isStrongSecret(value: string): boolean {
  return (
    value.trim().length >= MIN_AUTH_SECRET_LENGTH &&
    new Set(value).size >= MIN_DISTINCT_SECRET_CHARACTERS
  );
}

/** The rule a refinement of the base object reports, so the error can say which two names clash. */
const KEY_SEPARATION_RULE = "key-separation";

/** The rule reported for a Vercel deployment whose `APP_ENV` is not hosted (NUT-98 SEC-02). */
const VERCEL_HOSTED_RULE = "vercel-hosted";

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
const envSchema = z
  .object({
    APP_ENV: z.enum(APP_ENVS),
    EMAIL_TRANSPORT: z.enum(EMAIL_TRANSPORTS),
    /** Pooled connection, used by the runtime client (src/server/db.ts). */
    DATABASE_URL: postgresUrl,
    /** Direct connection, used by migrations and the seed. Never by the runtime. */
    DATABASE_URL_UNPOOLED: postgresUrl,
    /** Signs and encrypts what Better Auth issues (STORY-02.01). Never logged or printed. */
    BETTER_AUTH_SECRET: z.string().min(MIN_AUTH_SECRET_LENGTH).refine(isStrongSecret),
    /**
     * Keys the HMAC of every throttle row (NUT-97, architecture section 8 "The HMAC key"). Required on
     * every environment, because the identifier keys run everywhere and a built-in fallback would be a
     * hard-coded secret. Never logged or printed; never equal to `BETTER_AUTH_SECRET` (key separation).
     */
    RATE_LIMIT_HMAC_SECRET: z.string().min(MIN_AUTH_SECRET_LENGTH).refine(isStrongSecret),
    /**
     * The HTTP Basic password for every `/dev/*` route (C46). Optional here: it is required on the
     * preview by `previewSchema` below, and an unset key on `local` and `ci` leaves the gate off. At
     * least 43 characters when set. Never logged, printed or echoed in an error.
     */
    DEV_PAGES_KEY: z.string().min(MIN_DEV_PAGES_KEY_LENGTH).optional(),
    // Set by Vercel (host names without a scheme; `VERCEL_BRANCH_URL` only for a Git branch); absent
    // on a developer machine and in CI. `VERCEL_BRANCH_URL`, then `VERCEL_URL`, build the trusted
    // origins, the auth base URL and the cookie scheme (src/server/auth/origins.ts).
    // `VERCEL_PROJECT_PRODUCTION_URL` is read by no v1.0 environment (ADR-002 amendment 2027-01-01,
    // DEF-050): never build a link from it.
    /**
     * Set by Vercel itself. Not enumerated: `scripts/vercel-build.ts` already polices their values, and
     * this file only reads them to tell a deployment from a developer machine (`isVercelDeployment`).
     */
    VERCEL: z.string().optional(),
    VERCEL_ENV: z.string().optional(),
    VERCEL_URL: z.string().optional(),
    VERCEL_BRANCH_URL: z.string().optional(),
    VERCEL_PROJECT_PRODUCTION_URL: z.string().optional(),
    /**
     * Sentry project address (architecture section 8, S2). Optional: without it there is no `init`. An
     * https URL only. It is the one `SENTRY_*` name the app accepts; every other one is refused in
     * `parseEnv` (S6). Set by hand in Preview (H6b), never printed.
     */
    SENTRY_DSN: z.url({ protocol: /^https$/ }).optional(),
  })
  .superRefine((env, context) => {
    // A Vercel deployment is reachable by other people, so `local` and `ci` (which relax the throttle
    // and leave `/dev/*` open without a key) are refused there. Names only, never a value (SEC-02).
    if (isVercelDeployment(env) && !isHostedEnv(env.APP_ENV)) {
      context.addIssue({ code: "custom", path: ["APP_ENV"], params: { rule: VERCEL_HOSTED_RULE } });
    }
    if (env.RATE_LIMIT_HMAC_SECRET !== env.BETTER_AUTH_SECRET) return;
    // One issue per variable, so both names are reported; no value is ever part of the issue.
    for (const name of ["BETTER_AUTH_SECRET", "RATE_LIMIT_HMAC_SECRET"]) {
      context.addIssue({ code: "custom", path: [name], params: { rule: KEY_SEPARATION_RULE } });
    }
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

/**
 * Required only when `APP_ENV=preview`, which other people can reach: without the key `/dev/*` would
 * be open (C46). A separate check, like the Resend settings, so a missing key is reported together with
 * any other missing variable (NUT-98 QLT-01); a refinement of the base object would be skipped then.
 */
const previewSchema = z.object({ DEV_PAGES_KEY: z.string().min(MIN_DEV_PAGES_KEY_LENGTH) });

/** Variables whose blank value (spaces only) is reported as missing, like an empty one. */
const BLANK_IS_MISSING: ReadonlySet<string> = new Set([
  ...Object.keys(resendSchema.shape),
  "DEV_PAGES_KEY",
]);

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

  constructor(
    variables: readonly string[],
    missing: readonly string[],
    notes: readonly string[] = [],
  ) {
    const detail = variables
      .map((name) => `${name} (${missing.includes(name) ? "missing" : "invalid"})`)
      .join(", ");
    const extra = notes.map((note) => ` ${note}`).join("");
    super(
      `Invalid environment configuration: ${detail}.${extra} See .env.example for the expected names.`,
    );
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

/** True when the base check failed on the refinement named `rule`. */
function failedRule(base: ReturnType<typeof envSchema.safeParse>, rule: string): boolean {
  return (
    !base.success &&
    base.error.issues.some((issue) => issue.code === "custom" && issue.params?.["rule"] === rule)
  );
}

/** The variables behind every issue of the base check and, when they ran, the sender and preview checks. */
function invalidNames(
  base: ReturnType<typeof envSchema.safeParse>,
  resend: ReturnType<typeof resendSchema.safeParse> | undefined,
  preview: ReturnType<typeof previewSchema.safeParse> | undefined,
): string[] {
  const issues = [base, resend, preview].flatMap((result) =>
    result === undefined || result.success ? [] : issueNames(result.error),
  );
  return [...new Set(issues)];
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

  // The preview needs the `/dev/*` key (C46).
  const preview = cleaned["APP_ENV"] === "preview" ? previewSchema.safeParse(cleaned) : undefined;

  if (
    !base.success ||
    (resend !== undefined && !resend.success) ||
    (preview !== undefined && !preview.success)
  ) {
    const names = invalidNames(base, resend, preview);
    const missing = names.filter((name) => cleaned[name] === undefined);
    const notes = [
      ...(failedRule(base, KEY_SEPARATION_RULE)
        ? ["RATE_LIMIT_HMAC_SECRET must not equal BETTER_AUTH_SECRET."]
        : []),
      ...(failedRule(base, VERCEL_HOSTED_RULE)
        ? [
            "APP_ENV must be a hosted environment on a Vercel deployment (see VERCEL and VERCEL_ENV).",
          ]
        : []),
    ];
    throw new EnvValidationError(names, missing, notes);
  }

  const { EMAIL_TRANSPORT, ...rest } = base.data;
  if (EMAIL_TRANSPORT === "outbox") return { ...rest, EMAIL_TRANSPORT };
  if (resend === undefined) throw new Error("Resend settings were not validated.");
  return { ...rest, EMAIL_TRANSPORT, ...resend.data };
}
