/* Dates in the admin, always in the store's own time zone (Store settings). Pure, so forms can use it too. */

function format(date: Date, locale: string, options: Intl.DateTimeFormatOptions, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(date);
  } catch {
    // A time zone the server doesn't know: show UTC rather than fail the page.
    return new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(date);
  }
}

/** "26 Dec 2026, 19:47" */
export const dateTimeIn = (iso: string, timeZone: string) => format(new Date(iso), "en-GB", { dateStyle: "medium", timeStyle: "short" }, timeZone);

/** "26 Dec 2026" */
export const dateIn = (iso: string, timeZone: string) => format(new Date(iso), "en-GB", { dateStyle: "medium" }, timeZone);

/** "2026-12-26" */
export const dayIn = (date: Date, timeZone: string) => format(date, "en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }, timeZone);

export function isTimeZone(name: string): boolean {
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: name });
    return true;
  } catch {
    return false;
  }
}
