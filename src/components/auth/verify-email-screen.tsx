"use client";

import { LoaderCircleIcon } from "lucide-react";
import Link from "next/link";
import { PageHeading } from "@/components/app-shell/page-heading";
import { Button } from "@/components/ui/button";
import { DIARY_ROOT } from "@/lib/dates";
import { LOGIN_PATH } from "@/lib/safe-next";
import { LazyCheckEmail } from "./lazy-check-email";
import { SendNewLinkForm } from "./send-new-link-form";
import { StateHeading } from "./state-heading";
import { useDocumentTitle } from "./use-document-title";
import { useVerifyLink, type VerifyView } from "./use-verify-link";
import type { LinkStateLabels, VerifyEmailLabels } from "./verification-labels";

interface VerifyEmailScreenProps {
  readonly labels: VerifyEmailLabels;
  /** Whether the visitor has a session: the confirmed page then leads to the Diary (AC-3). */
  readonly signedIn: boolean;
  readonly showMailboxNote: boolean;
}

/** The document title of each state; `undefined` leaves the title as it is (checking, reading). */
function titleOf(view: VerifyView, labels: VerifyEmailLabels): string | undefined {
  if (view.kind === "confirmed") return labels.confirmed.documentTitle;
  if (view.kind === "expired") return labels.expired.documentTitle;
  if (view.kind === "failed") return labels.failed.documentTitle;
  return view.kind === "sendNew" ? labels.sendNew.documentTitle : undefined;
}

/** A result state: its heading takes focus, because the content arrives by script (AC-3). */
function LinkState({
  labels,
  children,
}: {
  readonly labels: LinkStateLabels;
  readonly children: React.ReactNode;
}) {
  return (
    <>
      <StateHeading>{labels.title}</StateHeading>
      <p>{labels.body}</p>
      {children}
    </>
  );
}

/** The button style is the whole width below 768 px (ux-spec 4.8.2). */
const ACTION_CLASS = "w-full md:w-fit";

/**
 * `/verify-email` (AUTH-03, NUT-117 AC-3 to AC-6): a mailed link lands here with its token in the
 * fragment. One state per view; no toast, no redirect and no timer (C29).
 */
export function VerifyEmailScreen({ labels, signedIn, showMailboxNote }: VerifyEmailScreenProps) {
  const { view, setView, retry } = useVerifyLink();
  useDocumentTitle(titleOf(view, labels));

  switch (view.kind) {
    case "reading":
      return null;
    case "checking":
      return (
        <div className="flex items-center gap-3">
          <LoaderCircleIcon
            aria-hidden="true"
            className="size-5 shrink-0 animate-spin motion-reduce:animate-none"
          />
          <PageHeading>{labels.checking}</PageHeading>
        </div>
      );
    case "confirmed":
      return (
        <LinkState labels={labels.confirmed}>
          <Button asChild className={ACTION_CLASS}>
            <Link href={signedIn ? DIARY_ROOT : LOGIN_PATH}>{labels.confirmed.action}</Link>
          </Button>
        </LinkState>
      );
    case "expired":
      return (
        <LinkState labels={labels.expired}>
          <Button
            type="button"
            className={ACTION_CLASS}
            onClick={() => {
              setView({ kind: "sendNew", focus: true });
            }}
          >
            {labels.expired.action}
          </Button>
        </LinkState>
      );
    case "failed":
      return (
        <LinkState labels={labels.failed}>
          <Button
            type="button"
            className={ACTION_CLASS}
            onClick={() => {
              void retry(view.token);
            }}
          >
            {labels.failed.action}
          </Button>
        </LinkState>
      );
    case "sendNew":
      return (
        <SendNewLinkForm
          labels={labels.sendNew}
          focusHeading={view.focus}
          onSent={(email) => {
            setView({ kind: "sent", email });
          }}
        />
      );
    case "sent":
      return (
        <LazyCheckEmail
          email={view.email}
          labels={labels.checkEmail}
          showMailboxNote={showMailboxNote}
        />
      );
    default: {
      const unreachable: never = view;
      return unreachable;
    }
  }
}
