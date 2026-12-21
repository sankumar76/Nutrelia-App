import "server-only";
import type { ErrorEvent } from "@sentry/nextjs";
import { isValidRequestId } from "@/lib/request-id";

// `beforeSend` for the Sentry SDK (architecture section 8, S4; NFR-04, NFR-13, threat B3). A pure
// allow-list: it builds a NEW event from the fields below and nothing else, so a field that a later
// SDK adds is dropped by default. Deleting known-bad fields is not acceptable, because it misses
// what is not known yet. Dropped on purpose: `request`, `user`, `contexts`, `extra`, `breadcrumbs`,
// `server_name`, `modules`, `spans`, every `tags` key but `request_id`, and frame `vars`.
//
// Free text is the risk: Prisma and validation messages echo call arguments (an email, a date of
// birth). A message or exception value survives only when it is a fixed code like `DEV_FAIL_PROBE`.

/** What a kept message or exception value must look like: a fixed upper-case code. */
const FIXED_CODE = /^[A-Z][A-Z0-9_]{0,63}$/;

/** Replaces any text that is not a fixed code. */
export const REDACTED = "REDACTED";

const EVENT_ID = /^[0-9a-f]{32}$/;
const SHORT_WORD = /^[A-Za-z][A-Za-z0-9_.:-]{0,63}$/;
// Release and environment come from our code (`VERCEL_GIT_COMMIT_SHA`, `APP_ENV`), so each has the
// narrowest shape that fits. A date (`2000-01-01`) or an address (`user@example.test`) matches none.
const RELEASE = /^[0-9a-f]{7,64}$/;
const ENVIRONMENT = /^[a-z][a-z0-9_-]{0,31}$/;
const SDK_NAME = /^[a-z][a-z0-9._-]{0,63}$/;
const SDK_VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}(?:[-+][A-Za-z0-9.-]{1,32})?$/;
const SDK_INTEGRATION = /^[A-Za-z][A-Za-z0-9_.]{0,63}$/;
/** `npm:@sentry/nextjs`: an ecosystem prefix, then an optional scope and a package name. */
const SDK_PACKAGE = /^[a-z]{2,16}:(?:@[a-z0-9-]{1,64}\/)?[a-z0-9._-]{1,64}$/;
/** A class name such as `PrismaClientKnownRequestError`. */
const TYPE_NAME = /^[A-Za-z_$][A-Za-z0-9_$.]{0,127}$/;
/** The SDK's severity words, typed from `ErrorEvent` so a change in the SDK is a type error here. */
type Level = NonNullable<ErrorEvent["level"]>;
const LEVELS: ReadonlyArray<Level> = ["fatal", "error", "warning", "log", "info", "debug"];

export interface ScrubbedFrame {
  readonly filename?: string;
  readonly abs_path?: string;
  readonly module?: string;
  readonly function?: string;
  readonly lineno?: number;
  readonly colno?: number;
  readonly in_app?: boolean;
  readonly pre_context?: string[];
  readonly context_line?: string;
  readonly post_context?: string[];
}

export interface ScrubbedException {
  readonly type?: string;
  readonly value?: string;
  readonly mechanism?: { readonly type: string; readonly handled?: boolean };
  readonly stacktrace?: { readonly frames: ScrubbedFrame[] };
}

export interface ScrubbedEvent {
  /** The SDK's `ErrorEvent` marks an error with `type: undefined`; the key adds nothing to the envelope. */
  readonly type: undefined;
  readonly event_id?: string;
  readonly timestamp?: number;
  readonly level?: Level;
  readonly platform?: string;
  readonly environment?: string;
  readonly release?: string;
  readonly message?: string;
  readonly sdk?: {
    readonly name?: string;
    readonly version?: string;
    readonly integrations?: string[];
    readonly packages?: { readonly name: string; readonly version: string }[];
  };
  readonly fingerprint?: string[];
  readonly transaction?: string;
  readonly tags?: { readonly request_id: string };
  readonly exception?: { readonly values: ScrubbedException[] };
}

type Fields = Readonly<Record<string, unknown>>;

function isRecord(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function matching(value: unknown, pattern: RegExp): string | undefined {
  return typeof value === "string" && pattern.test(value) ? value : undefined;
}

function finiteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function strings(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items: unknown[] = value;
  return items.filter((item): item is string => typeof item === "string");
}

/** `{ [key]: value }` when `value` is set, otherwise `{}`, so an absent field is a missing key. */
function optional<K extends string, V>(key: K, value: V | undefined): { [P in K]?: V } {
  const result: Partial<Record<K, V>> = {};
  if (value !== undefined) result[key] = value;
  return result;
}

/** Free text is kept only when it is a fixed code; anything else becomes `REDACTED`. */
function redactedText(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  return FIXED_CODE.test(value) ? value : REDACTED;
}

/** The route pattern only: the query string and fragment are removed (S4). */
function routeOf(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const end = value.search(/[?#]/);
  return end === -1 ? value : value.slice(0, end);
}

function scrubFrame(frame: Fields): ScrubbedFrame {
  return {
    ...optional("filename", typeof frame["filename"] === "string" ? frame["filename"] : undefined),
    ...optional("abs_path", typeof frame["abs_path"] === "string" ? frame["abs_path"] : undefined),
    ...optional("module", typeof frame["module"] === "string" ? frame["module"] : undefined),
    ...optional("function", typeof frame["function"] === "string" ? frame["function"] : undefined),
    ...optional("lineno", finiteNumber(frame["lineno"])),
    ...optional("colno", finiteNumber(frame["colno"])),
    ...optional("in_app", typeof frame["in_app"] === "boolean" ? frame["in_app"] : undefined),
    ...optional("pre_context", strings(frame["pre_context"])),
    ...optional(
      "context_line",
      typeof frame["context_line"] === "string" ? frame["context_line"] : undefined,
    ),
    ...optional("post_context", strings(frame["post_context"])),
  };
}

function scrubFrames(stacktrace: unknown): { readonly frames: ScrubbedFrame[] } | undefined {
  if (!isRecord(stacktrace) || !Array.isArray(stacktrace["frames"])) return undefined;
  const frames: unknown[] = stacktrace["frames"];
  return { frames: frames.filter(isRecord).map(scrubFrame) };
}

function scrubMechanism(mechanism: unknown): ScrubbedException["mechanism"] {
  if (!isRecord(mechanism)) return undefined;
  // The SDK's `Mechanism` requires a `type`; a value that is not a short word is replaced, as an
  // exception type is, rather than dropping the whole mechanism.
  return {
    type: matching(mechanism["type"], SHORT_WORD) ?? REDACTED,
    ...optional(
      "handled",
      typeof mechanism["handled"] === "boolean" ? mechanism["handled"] : undefined,
    ),
  };
}

function scrubException(exception: Fields): ScrubbedException {
  const type = typeof exception["type"] === "string" ? exception["type"] : undefined;
  return {
    ...optional("type", type === undefined ? undefined : (matching(type, TYPE_NAME) ?? REDACTED)),
    ...optional("value", redactedText(exception["value"])),
    ...optional("mechanism", scrubMechanism(exception["mechanism"])),
    ...optional("stacktrace", scrubFrames(exception["stacktrace"])),
  };
}

function scrubExceptions(exception: unknown): ScrubbedEvent["exception"] {
  if (!isRecord(exception) || !Array.isArray(exception["values"])) return undefined;
  const values: unknown[] = exception["values"];
  return { values: values.filter(isRecord).map(scrubException) };
}

function scrubSdk(sdk: unknown): ScrubbedEvent["sdk"] {
  if (!isRecord(sdk)) return undefined;
  const packages: unknown[] = Array.isArray(sdk["packages"]) ? sdk["packages"] : [];
  return {
    ...optional("name", matching(sdk["name"], SDK_NAME)),
    ...optional("version", matching(sdk["version"], SDK_VERSION)),
    ...optional(
      "integrations",
      strings(sdk["integrations"])?.filter((name) => SDK_INTEGRATION.test(name)),
    ),
    packages: packages.filter(isRecord).flatMap((item) => {
      const name = matching(item["name"], SDK_PACKAGE);
      const version = matching(item["version"], SDK_VERSION);
      return name === undefined || version === undefined ? [] : [{ name, version }];
    }),
  };
}

function scrubTags(tags: unknown): ScrubbedEvent["tags"] {
  const requestId = isRecord(tags) ? tags["request_id"] : undefined;
  return typeof requestId === "string" && isValidRequestId(requestId)
    ? { request_id: requestId }
    : undefined;
}

function scrubLevel(level: unknown): Level | undefined {
  return LEVELS.find((known) => known === level);
}

/**
 * A new event holding only the allow-listed fields of `event`, with every free-text value redacted
 * unless it is a fixed code. It never returns `null`: the report is kept, without its detail.
 * Anything that is not an object gives an empty event.
 */
export function scrubSentryEvent(event: unknown): ScrubbedEvent {
  if (!isRecord(event)) return { type: undefined };
  const platform = matching(event["platform"], SHORT_WORD);
  return {
    type: undefined,
    ...optional("event_id", matching(event["event_id"], EVENT_ID)),
    ...optional("timestamp", finiteNumber(event["timestamp"])),
    ...optional("level", scrubLevel(event["level"])),
    ...optional("platform", platform),
    ...optional("environment", matching(event["environment"], ENVIRONMENT)),
    ...optional("release", matching(event["release"], RELEASE)),
    ...optional("message", redactedText(event["message"])),
    ...optional("sdk", scrubSdk(event["sdk"])),
    ...optional("fingerprint", strings(event["fingerprint"])),
    ...optional("transaction", routeOf(event["transaction"])),
    ...optional("tags", scrubTags(event["tags"])),
    ...optional("exception", scrubExceptions(event["exception"])),
  };
}
