/**
 * The local calendar day of a moment, as YYYY-MM-DD, for example 2026-12-20.
 * `timeZone` is an IANA name, for example "Asia/Kolkata". Without it, the function uses the time
 * zone of the device. Tests pass a fixed time zone, so they do not depend on the machine.
 */
export function localDay(now: Date, timeZone?: string): string {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(now);
    const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
    return `${get("year")}-${get("month")}-${get("day")}`;
}

/** The day that is `count` days after `day` (YYYY-MM-DD). `count` can be negative. */
export function addDays(day: string, count: number): string {
    const [year, month, date] = day.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, date + count)).toISOString().slice(0, 10);
}
