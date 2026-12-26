import { COURSE_UNITS } from "@/lib/course-outline";
import { count } from "@/lib/progress/summary";
import { MiniFan } from "../mini-fan";
import styles from "./progress.module.css";

/** One fan of feathers for each unit. A feather is lit when the learner knows its sign. */
export function SignFans({ learned }: { learned: ReadonlySet<string> }) {
    return (
        <ul className="mt-5 grid grid-cols-2 gap-5 md:grid-cols-4">
            {COURSE_UNITS.map(({ title, colour, signs }, u) => {
                const known = signs.filter(({ slug }) => learned.has(slug)).length;
                return (
                    <li key={title}>
                        <MiniFan
                            colour={colour}
                            lit={signs.map(({ slug }) => learned.has(slug))}
                            className={styles.feather}
                            delay={u * 70}
                        />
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
