import { splitLinks } from "@/lib/linkify";

/**
 * A message body as text: line breaks are kept and `http(s)` URLs become links. The body is
 * rendered as React text nodes, so HTML in it shows as characters and never runs (AC-4).
 */
export function OutboxMessageBody({ text }: { readonly text: string }) {
  return (
    <div className="max-w-prose font-sans [overflow-wrap:anywhere] break-words whitespace-pre-wrap">
      {splitLinks(text).map((segment, index) =>
        segment.kind === "link" ? (
          <a
            // The segments of one body never reorder, so the position is a stable key.
            key={index}
            href={segment.value}
            rel="noopener noreferrer"
            className="text-primary underline underline-offset-4"
          >
            {segment.value}
          </a>
        ) : (
          segment.value
        ),
      )}
    </div>
  );
}
