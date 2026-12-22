import { vi } from "vitest";

// QA helpers for the NUT-13 acceptance tests: capture everything that could be a log line and
// build the sentinel values. Secrets are assembled at run time so no committed text looks like a
// provider key (design section 14).

// NUT-98 AC-2 contract change: on the preview Resend sends only to a provider test sink, so the
// sentinel recipient is a sink address (valid in every environment). It still never appears in a log.
export const ADDR = "delivered+sentinel.addr@resend.dev";
export const SUBJECT = "SENTINEL_SUBJECT_91c2";
export const TOKEN = "SENTINEL_TOKEN_0b13";
export const BODY = `SENTINEL_BODY_5d7e https://example.test/verify?token=${TOKEN}`;
export const KEY = ["FAKE", "KEY", "SENTINEL", "a4f8"].join("_");
export const FROM = "Nutrelia <noreply@example.test>";
export const SENTINELS = [
  ADDR,
  "sentinel.addr",
  SUBJECT,
  "SENTINEL_BODY_5d7e",
  TOKEN,
  KEY,
  "noreply@example.test",
] as const;

export const MESSAGE = { to: ADDR, subject: SUBJECT, text: BODY } as const;

export interface LogCapture {
  /** Every argument of every console call and every stdout/stderr chunk, stringified. */
  text(): string;
  /** Number of captured entries (so a "nothing logged" check can prove the capture works). */
  count(): number;
  restore(): void;
}

function render(value: unknown): string {
  if (typeof value === "string") return value;
  if (value instanceof Error) {
    return JSON.stringify({
      name: value.name,
      message: value.message,
      stack: value.stack,
      cause: render(value.cause),
    });
  }
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/** Spies on console.* and process.stdout/stderr.write; nothing reaches the real streams. */
export function captureLogs(): LogCapture {
  const entries: string[] = [];
  const spies = (["log", "info", "warn", "error", "debug", "trace"] as const).map((method) =>
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      entries.push(args.map(render).join(" "));
    }),
  );
  const out = vi.spyOn(process.stdout, "write").mockImplementation((chunk: unknown) => {
    entries.push(render(chunk));
    return true;
  });
  const err = vi.spyOn(process.stderr, "write").mockImplementation((chunk: unknown) => {
    entries.push(render(chunk));
    return true;
  });
  return {
    text: () => entries.join("\n"),
    count: () => entries.length,
    restore: () => {
      for (const spy of [...spies, out, err]) spy.mockRestore();
    },
  };
}
