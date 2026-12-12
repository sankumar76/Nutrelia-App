const formatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

/**
 * "18 Nov 2026, 14:05 UTC". Fixed to UTC so the text does not depend on the server's time zone
 * or locale settings; the zone is stated because the viewer's own is not known on the server.
 */
export function formatUtcTimestamp(date: Date): string {
  return `${formatter.format(date)} UTC`;
}
