/**
 * The `aria-describedby` of a form input: the hint, then the inline error, only the ones on screen.
 * `undefined` when there is neither, so the attribute is left off. Shared by the auth fields.
 */
export function describedByOf(parts: {
  readonly hintId: string | undefined;
  readonly errorId: string | undefined;
}): string | undefined {
  const ids = [parts.hintId, parts.errorId].filter((id): id is string => id !== undefined);
  return ids.length === 0 ? undefined : ids.join(" ");
}
