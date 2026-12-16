import type * as React from "react";
import { cn } from "@/lib/utils";

// Local edits to the CLI output (ADR-005, NUT-14): --tap min height, --field-border border on a
// solid surface, 2 px --error border when invalid; no per-component focus ring (the global outline
// in globals.css applies). The value text and placeholder size and the vertical padding come from
// `field-text` (the `--fs-input` token: 16 px below 768 px, 14 px from 768 px, Q29); never put
// `text-sm` or `text-base` on a field. `file:text-sm` is the file-picker button, not typed text.
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "border-input bg-surface-solid text-foreground file:text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive field-text min-h-(--tap) w-full min-w-0 rounded-lg border px-3 transition-colors file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-2",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
