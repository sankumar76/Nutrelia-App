import { measurePasswordStrength, STRENGTH_MAX, type StrengthLevel } from "@/lib/password-strength";
import { cn } from "@/lib/utils";

/** The fill of the segments that are lit, by level. Colour is a second cue: the text carries the meaning. */
const FILL: Readonly<Record<StrengthLevel, string>> = {
  empty: "bg-border",
  weak: "bg-destructive",
  fair: "bg-(--warning)",
  good: "bg-primary",
  strong: "bg-(--success)",
};

const SEGMENTS = Array.from({ length: STRENGTH_MAX }, (_, index) => index);

interface PasswordStrengthProps {
  readonly password: string;
  /** Accessible name of the meter ("Password strength"). */
  readonly label: string;
  /** "Strength: Weak" and the other levels, already translated. */
  readonly text: Readonly<Record<StrengthLevel, string>>;
}

/**
 * The live strength meter (AC-4): four segments and a line of text. It exposes its name, value and
 * maximum to assistive technology (`role="meter"`), and the written level, not the colour, carries
 * the meaning. It is not a live region, so typing does not make a screen reader chatter. Under
 * `prefers-reduced-motion` nothing animates; the global rule already turns transitions off.
 */
export function PasswordStrength({ password, label, text }: PasswordStrengthProps) {
  const { level, score } = measurePasswordStrength(password);

  return (
    <div className="flex flex-col gap-1.5" data-level={level}>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={STRENGTH_MAX}
        aria-valuenow={score}
        aria-valuetext={text[level]}
        className="flex gap-1"
      >
        {SEGMENTS.map((segment) => (
          <span
            key={segment}
            aria-hidden="true"
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors",
              segment < score ? FILL[level] : FILL.empty,
            )}
          />
        ))}
      </div>
      <p className="text-muted-foreground text-xs">{text[level]}</p>
    </div>
  );
}
