import { vi } from "vitest";

// Captures everything the server code writes through `console.*` (the fixed-word logger of
// `src/server/log/log-event.ts` uses `console.error`, `console.warn` and `console.info`).

export type LogLine = Readonly<Record<string, unknown>>;

export interface Capture {
  /** Every call, its arguments stringified, in order. */
  readonly raw: string[];
  /** Lines that parse as the logger's JSON. */
  events(): LogLine[];
  eventsNamed(name: string): LogLine[];
  clear(): void;
  restore(): void;
}

function text(value: unknown): string {
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export function captureLogs(): Capture {
  const raw: string[] = [];
  const spies = (["log", "info", "warn", "error", "debug"] as const).map((method) =>
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      raw.push(args.map(text).join(" "));
    }),
  );
  const events = (): LogLine[] =>
    raw.flatMap((line) => {
      try {
        const parsed: unknown = JSON.parse(line);
        return typeof parsed === "object" && parsed !== null
          ? [Object.fromEntries(Object.entries(parsed))]
          : [];
      } catch {
        return [];
      }
    });
  return {
    raw,
    events,
    eventsNamed: (name) => events().filter((line) => line.event === name),
    clear: () => {
      raw.length = 0;
    },
    restore: () => {
      for (const spy of spies) spy.mockRestore();
    },
  };
}
