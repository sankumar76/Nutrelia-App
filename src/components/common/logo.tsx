import { Leaf } from "lucide-react";
import { useId } from "react";
import { cn } from "@/lib/utils";

interface LogoProps {
  /** Brand name, passed by the server parent from `en.json` (App.name). */
  readonly name: string;
  /** Extra classes for the whole logo, for example another text colour on the side menu. */
  readonly className?: string;
}

/**
 * Nutrelia logo: a rounded mark filled with the `--logo-a` to `--logo-b` gradient and the app name
 * (AC-8). The gradient is decorative and is used nowhere else except progress rings (UX section 7).
 * The gradient id is unique per instance so two logos on one page never share a definition.
 */
export function Logo({ name, className }: LogoProps) {
  const gradientId = useId();

  return (
    <span
      className={cn("text-h2 text-foreground inline-flex items-center gap-2 font-bold", className)}
    >
      <span className="relative grid size-8 place-items-center">
        <svg
          aria-hidden="true"
          focusable="false"
          viewBox="0 0 32 32"
          className="absolute inset-0 size-8"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" className="[stop-color:var(--logo-a)]" />
              <stop offset="1" className="[stop-color:var(--logo-b)]" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" rx="12" fill={`url(#${gradientId})`} />
        </svg>
        <Leaf aria-hidden="true" className="text-logo-ink relative size-5" />
      </span>
      <span data-slot="logo-name">{name}</span>
    </span>
  );
}
