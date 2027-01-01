import type { MailboxNoteLabels } from "./verification-labels";

/** The developer test mailbox page. */
const MAILBOX_PATH = "/dev/outbox";

/**
 * Where a tester finds the link while no real mail is sent (ux-spec 4.8.2). The server decides
 * whether to show it. A plain note: not an alert and not a live region. A plain `<a>`, so nothing
 * prefetches the gated page.
 */
export function TestMailboxNote({ labels }: { readonly labels: MailboxNoteLabels }) {
  return (
    <p
      data-slot="test-mailbox-note"
      className="bg-surface-2 text-foreground rounded-lg p-3 text-sm"
    >
      {labels.before}
      <a href={MAILBOX_PATH} className="text-brand-ink font-semibold underline underline-offset-4">
        {labels.link}
      </a>
      {labels.after}
    </p>
  );
}
