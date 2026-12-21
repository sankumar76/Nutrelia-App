/**
 * The one line an all-required auth form shows above its first field (UX 4.5 R-1, WCAG 2.2 SC 3.3.2):
 * plain visible text in the normal colour, not a live region, not focusable, no asterisk. The text is
 * passed in because it comes from `en.json` (NFR-10). A form that mixes required and optional fields
 * does not use it: each optional label ends with "(optional)" instead.
 */
export function AllFieldsRequired({ children }: { readonly children: string }) {
  return <p className="text-body">{children}</p>;
}
