/**
 * The `aria-describedby` of a form input: the hint, the 18+ block message it points at (register
 * only), then the inline error, only the ones on screen.
 * `undefined` when there is neither, so the attribute is left off. Shared by the auth fields.
 */
export function describedByOf(parts: {
  readonly hintId: string | undefined;
  readonly blockedById?: string | undefined;
  readonly errorId: string | undefined;
}): string | undefined {
  const ids = [parts.hintId, parts.blockedById, parts.errorId].filter(
    (id): id is string => id !== undefined,
  );
  return ids.length === 0 ? undefined : ids.join(" ");
}
