/**
 * A sentence with the person's address in bold in place of `{email}`; the address wraps anywhere, so
 * it never widens a 320 px screen. The sentence itself never depends on the address.
 */
export function SentenceWithEmail({
  template,
  email,
}: {
  readonly template: string;
  readonly email: string;
}) {
  const [before = "", after = ""] = template.split("{email}");
  return (
    <>
      {before}
      <strong className="[overflow-wrap:anywhere]">{email}</strong>
      {after}
    </>
  );
}
