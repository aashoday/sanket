import { COURSE_UNITS } from "@/lib/course-outline";
import { count } from "@/lib/progress/summary";
import { Feather } from "../feather";
import styles from "./progress.module.css";

/** One fan of feathers for each unit. A feather is lit when the learner knows its sign. */
export function SignFans({ learned }: { learned: ReadonlySet<string> }) {
    return (
        <ul className="mt-5 grid grid-cols-2 gap-5 md:grid-cols-4">
            {COURSE_UNITS.map(({ title, colour, signs }, u) => {
                const known = signs.filter((slug) => learned.has(slug)).length;
                const step = 150 / signs.length;
                return (
                    <li key={title}>
                        <svg viewBox="-160 -166 320 176" aria-hidden="true">
                            {signs.map((slug, i) => (
                                <g
                                    key={slug}
                                    transform={`rotate(${((i - (signs.length - 1) / 2) * step).toFixed(1)}) translate(0 -120) scale(.52)`}
                                >
                                    <g
                                        className={styles.feather}
                                        style={
                                            {
                                                "--delay": `${u * 70 + i * 22}ms`,
                                            } as React.CSSProperties
                                        }
                                    >
                                        <Feather colour={learned.has(slug) ? colour : "off"} />
                                    </g>
                                </g>
                            ))}
                        </svg>
                        <h3 className="mt-3 text-2xl leading-tight font-extrabold">{title}</h3>
                        <p className="text-muted-foreground">
                            {known} of {count(signs.length, "sign")}
                        </p>
                    </li>
                );
            })}
        </ul>
    );
}
