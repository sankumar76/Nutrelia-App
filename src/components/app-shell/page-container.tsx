import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The one `main` of a page (NUT-15 AC-7): centred, at most 1280 px wide, 16 px padding below 768 px
 * and 24 px from 768 px (UX section 4.1). It is the skip link's target, so it can take focus but
 * shows no ring of its own. Under the phone bottom bar it adds the bar's height as bottom padding
 * (`--bottom-bar-h`, set by the shell from `--bottom-bar-size`), so the last line is never hidden.
 */
export function PageContainer({
  className,
  children,
}: {
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className={cn(
        "mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 p-4 pb-[calc(1rem+var(--bottom-bar-h,0px))] focus:outline-none md:p-6",
        className,
      )}
    >
      {children}
    </main>
  );
}
