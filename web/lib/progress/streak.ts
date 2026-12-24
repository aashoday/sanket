import { addDays } from "@/lib/progress/day";
import { xpOn } from "@/lib/progress/xp";

const WEEKDAYS = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
] as const;

/** The first day of the week: 0 is Sunday, 1 is Monday, and so on, as in `Date.getUTCDay`. */
export type WeekStart = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** 0 for Sunday to 6 for Saturday. It works on the day text, so the time zone does not matter. */
function weekdayIndex(day: string): number {
    const [year, month, date] = day.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, date)).getUTCDay();
}

/**
 * "Days in a row": the number of local days in a row with XP.
 * - If `today` has XP, the run ends today.
 * - If `today` has no XP yet, the run ends yesterday. The learner can still keep it.
 * - If neither day has XP, the streak is 0. The first XP after a missed day makes it 1.
 * XP and signs are never lost. This function only reads `xpByDay`.
 */
export function streakLength(xpByDay: Readonly<Record<string, number>>, today: string): number {
    let day = xpOn(xpByDay, today) > 0 ? today : addDays(today, -1);
    let length = 0;
    while (xpOn(xpByDay, day) > 0) {
        length += 1;
        day = addDays(day, -1);
    }
    return length;
}

export type WeekDay = {
    day: string;
    /** `tick`: a day with XP. `dashed`: a day without XP. `ring`: today. */
    mark: "tick" | "dashed" | "ring";
    xp: number;
    /** Text for screen readers, for example "Monday, 12 XP". */
    label: string;
};

/** The 7 days of "This week". The week has `today` in it and starts on `weekStartsOn`. */
export function weekRow(
    xpByDay: Readonly<Record<string, number>>,
    today: string,
    weekStartsOn: WeekStart = 1,
): WeekDay[] {
    const offset = (weekdayIndex(today) - weekStartsOn + 7) % 7;
    const first = addDays(today, -offset);
    return Array.from({ length: 7 }, (_, index): WeekDay => {
        const day = addDays(first, index);
        const xp = xpOn(xpByDay, day);
        const name = WEEKDAYS[weekdayIndex(day)];
        if (day === today) {
            const text = xp > 0 ? `${xp} XP` : "no XP yet";
            return { day, mark: "ring", xp, label: `${name}, today, ${text}` };
        }
        if (xp > 0) {
            return { day, mark: "tick", xp, label: `${name}, ${xp} XP` };
        }
        return { day, mark: "dashed", xp, label: `${name}, ${day > today ? "not yet" : "no XP"}` };
    });
}
