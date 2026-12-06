import type * as React from "react";
import { cn } from "@/lib/utils";

// Local edits to the CLI output (ADR-005, NUT-14): --tap min height, --field-border border on a
// solid surface, 14 px text, 2 px --error border when invalid; no per-component focus ring (the
// global outline in globals.css applies).
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "border-input bg-surface-solid text-foreground file:text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive min-h-(--tap) w-full min-w-0 rounded-lg border px-3 py-2 text-sm transition-colors file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-2",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
