"use client";

import { LoaderCircleIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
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
  /** The address of a signed-in unverified visitor, where their new link goes (AC-6). */
  readonly sessionEmail?: string | undefined;
  readonly showMailboxNote: boolean;
}

type ResultView = Extract<VerifyView, { kind: "confirmed" | "expired" | "failed" }>;
type RequestView = Extract<VerifyView, { kind: "sendNew" | "sent" }>;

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
  readonly children: ReactNode;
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

function ActionButton({
  label,
  onClick,
}: {
  readonly label: string;
  readonly onClick: () => void;
}) {
  return (
    <Button type="button" className={ACTION_CLASS} onClick={onClick}>
      {label}
    </Button>
  );
}

function CheckingState({ label }: { readonly label: string }) {
  return (
    <div className="flex items-center gap-3">
      <LoaderCircleIcon
        aria-hidden="true"
        className="size-5 shrink-0 animate-spin motion-reduce:animate-none"
      />
      <PageHeading>{label}</PageHeading>
    </div>
  );
}

interface ResultStateProps {
  readonly view: ResultView;
  readonly labels: VerifyEmailLabels;
  readonly signedIn: boolean;
  readonly onSendNew: () => void;
  readonly onRetry: (token: string) => Promise<void>;
}

/** What the posted token led to: confirmed, expired or a fault that can be tried again. */
function ResultState({ view, labels, signedIn, onSendNew, onRetry }: ResultStateProps) {
  if (view.kind === "confirmed") {
    return (
      <LinkState labels={labels.confirmed}>
        <Button asChild className={ACTION_CLASS}>
          <Link href={signedIn ? DIARY_ROOT : LOGIN_PATH}>{labels.confirmed.action}</Link>
        </Button>
      </LinkState>
    );
  }
  if (view.kind === "expired") {
    return (
      <LinkState labels={labels.expired}>
        <ActionButton label={labels.expired.action} onClick={onSendNew} />
      </LinkState>
    );
  }
  const { token } = view;
  return (
    <LinkState labels={labels.failed}>
      <ActionButton label={labels.failed.action} onClick={() => void onRetry(token)} />
    </LinkState>
  );
}

interface RequestStateProps extends Omit<VerifyEmailScreenProps, "signedIn"> {
  readonly view: RequestView;
  readonly onSent: (email: string) => void;
}

/** Asking for a new link, then Check your email in the same place. */
function RequestState({ view, labels, sessionEmail, showMailboxNote, onSent }: RequestStateProps) {
  if (view.kind === "sent") {
    return (
      <LazyCheckEmail
        email={view.email}
        labels={labels.checkEmail}
        showMailboxNote={showMailboxNote}
      />
    );
  }
  return (
    <SendNewLinkForm
      labels={labels.sendNew}
      focusHeading={view.focus}
      sessionEmail={sessionEmail}
      onSent={onSent}
    />
  );
}

/**
 * `/verify-email` (AUTH-03, NUT-117 AC-3 to AC-6): a mailed link lands here with its token in the
 * fragment. One state per view; no toast, no redirect and no timer (C29).
 */
export function VerifyEmailScreen(props: VerifyEmailScreenProps) {
  const { labels, signedIn } = props;
  const { view, setView, retry } = useVerifyLink();
  useDocumentTitle(titleOf(view, labels));

  switch (view.kind) {
    case "reading":
      return null;
    case "checking":
      return <CheckingState label={labels.checking} />;
    case "confirmed":
    case "expired":
    case "failed":
      return (
        <ResultState
          view={view}
          labels={labels}
          signedIn={signedIn}
          onSendNew={() => {
            setView({ kind: "sendNew", focus: true });
          }}
          onRetry={retry}
        />
      );
    case "sendNew":
    case "sent":
      return (
        <RequestState
          {...props}
          view={view}
          onSent={(email) => {
            setView({ kind: "sent", email });
          }}
        />
      );
    default: {
      const unreachable: never = view;
      return unreachable;
    }
  }
}
