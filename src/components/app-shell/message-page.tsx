import type { ReactNode } from "react";
import { PageContainer } from "./page-container";
import { PageHeading } from "./page-heading";

/**
 * The safe-failure page template (UX section 6, SCR-24): an icon, the H1, one sentence and one
 * primary button back to a safe place. Used by the not-found and error pages.
 */
export function MessagePage({
  icon,
  title,
  body,
  children,
}: {
  /** A decorative icon element; hidden from assistive technology here. */
  readonly icon: ReactNode;
  readonly title: string;
  readonly body: string;
  /** The primary action. */
  readonly children: ReactNode;
}) {
  return (
    <PageContainer className="items-center justify-center text-center">
      <div className="flex max-w-md flex-col items-center gap-4 py-10">
        <span
          aria-hidden="true"
          className="bg-surface-2 text-brand-ink grid size-14 place-items-center rounded-full [&_svg]:size-7"
        >
          {icon}
        </span>
        <PageHeading>{title}</PageHeading>
        <p className="text-muted-foreground">{body}</p>
        {children}
      </div>
    </PageContainer>
  );
}
