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
 * "18 Nov 2026, 14:05", read in UTC. Fixed to UTC so the text does not depend on the server's time
 * zone or locale settings. The caller states the zone, from the message file, because the
 * viewer's own is not known on the server.
 */
export function formatUtcTimestamp(date: Date): string {
  return formatter.format(date);
}
