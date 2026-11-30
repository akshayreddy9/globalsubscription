/**
 * Converts the team's working hours (a wall-clock range in one time zone) into instants,
 * so they can be shown in each visitor's own time zone.
 */

function zoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(instant)
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return asUtc - instant.getTime();
}

/** The instant at which `hh:mm` occurs on the given calendar day in `timeZone`. */
export function zonedTimeToInstant(year: number, month: number, day: number, hhmm: string, timeZone: string): Date {
  const [h, m] = hhmm.split(":").map(Number);
  const guess = Date.UTC(year, month - 1, day, h, m);
  return new Date(guess - zoneOffsetMs(new Date(guess), timeZone));
}

export interface Shift {
  opens: Date;
  closes: Date;
  isOpen: boolean;
}

/** Today's shift in the team's time zone, relative to `now`. */
export function currentShift(now: Date, hours: { timeZone: string; open: string; close: string }): Shift {
  const today = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: hours.timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const [y, mo, d] = [+today.year, +today.month, +today.day];
  const opens = zonedTimeToInstant(y, mo, d, hours.open, hours.timeZone);
  const closes = zonedTimeToInstant(y, mo, d, hours.close, hours.timeZone);
  return { opens, closes, isOpen: now >= opens && now < closes };
}
