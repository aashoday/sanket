import { Check, Feather as FeatherIcon, Lock, UserRound, Video } from "lucide-react";
import { COURSE_UNITS } from "@/lib/course-outline";
import { BADGES } from "@/lib/progress/badges";
import type { ProgressState } from "@/lib/progress/state";
import styles from "./progress.module.css";

/** The picture on a badge, and the word for what it counts. */
const LOOK: Record<string, { mark: React.ReactNode; counts: string }> = {
    "first-lesson": { mark: <FeatherIcon />, counts: "lesson" },
    "greetings-done": { mark: "1", counts: "unit" },
    "10-signs": { mark: "10", counts: "signs" },
    "25-signs": { mark: "25", counts: "signs" },
    "first-practice": { mark: <Video />, counts: "practice" },
    "looks-like-it": { mark: <Check />, counts: "result" },
    "slow-and-steady": { mark: "½×", counts: "times" },
    "every-angle": { mark: <UserRound />, counts: "sides" },
    "7-day-streak": { mark: "7", counts: "days" },
    "30-day-streak": { mark: "30", counts: "days" },
};

/** "26 December 2026". The day is a calendar day, so the time zone must not move it. */
const DATE = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });

/** An earned badge is the eye of a feather. */
function Medal({ earned, children }: { earned: boolean; children: React.ReactNode }) {
    return (
        <div
            aria-hidden="true"
            className={`relative grid aspect-[100/112] w-18 place-items-center font-heading text-2xl font-extrabold ${
                earned ? "text-night" : "text-muted-foreground"
            }`}
        >
            <svg viewBox="-50 -56 100 112" className="absolute inset-0">
                {earned ? (
                    <>
                        <ellipse rx="46" ry="52" fill="#2549c9" />
                        <ellipse rx="37" ry="42" fill="#00b8a6" />
                        <ellipse rx="28" ry="32" fill="#ffd23f" />
                    </>
                ) : (
                    <ellipse
                        rx="45"
                        ry="51"
                        fill="none"
                        strokeWidth="3"
                        strokeDasharray="7 7"
                        className="stroke-input"
                    />
                )}
            </svg>
            <span className="relative [&>svg]:size-6 [&>svg]:stroke-[2.6]">{children}</span>
        </div>
    );
}

export function BadgeList({ state, today }: { state: ProgressState; today: string }) {
    return (
        <ul className="mt-4 grid gap-x-11 gap-y-3 md:grid-cols-2">
            {BADGES.map((badge, i) => {
                const { id, name, how, target } = badge;
                const earned = Object.hasOwn(state.badges, id) ? state.badges[id] : null;
                const have = Math.min(badge.count({ state, units: COURSE_UNITS, today }), target);
                const { mark, counts } = LOOK[id];
                return (
                    <li key={id} className="grid grid-cols-[4.5rem_1fr] items-center gap-5 py-3">
                        <Medal earned={earned !== null}>{mark}</Medal>
                        <div className="text-muted-foreground">
                            <h3 className="font-sans text-xl font-bold text-foreground">{name}</h3>
                            {earned !== null ? (
                                <p>Earned {DATE.format(new Date(earned))}</p>
                            ) : (
                                <>
                                    <p>{how}</p>
                                    <div className="mt-2 mb-1 h-2 max-w-65 overflow-hidden rounded-full bg-rail">
                                        <div
                                            className={`h-full bg-teal ${styles.bar}`}
                                            style={
                                                {
                                                    width: `${(have / target) * 100}%`,
                                                    "--delay": `${250 + i * 40}ms`,
                                                } as React.CSSProperties
                                            }
                                        />
                                    </div>
                                    <p className="flex items-center gap-1.5">
                                        <Lock aria-hidden="true" className="size-4" />
                                        <span className="sr-only">Not earned yet: </span>
                                        {have} of {target} {counts}
                                    </p>
                                </>
                            )}
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}
