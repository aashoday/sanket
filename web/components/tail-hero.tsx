import { cn } from "cn";
import type { OutlineUnit } from "@/lib/course-outline";
import { MorTail } from "./mor-tail";

/** A panel as wide as the window. */
export const WIDE = "relative left-1/2 w-screen -translate-x-1/2 overflow-hidden";

type Props = {
    units: readonly OutlineUnit[];
    /** See `MorTail`. */
    learned?: ReadonlySet<string>;
    /** See `MorTail`. */
    fresh?: readonly string[];
    /** The h1, the text and the buttons. */
    children: React.ReactNode;
};

/** The dark panel of Home, Learn and "Lesson complete", with Mor's tail. */
export function TailHero({ units, learned, fresh, children }: Props) {
    return (
        <section
            className={cn(
                WIDE,
                "-mt-4 bg-night text-white [--focus:#fff] md:-mt-8",
                // On a phone the tail comes first, so that the learner sees the feathers light.
                fresh && "flex flex-col-reverse pb-8 lg:block lg:pb-0",
            )}
        >
            <div className="mx-auto max-w-280 px-4 pt-10 md:px-8 lg:flex lg:min-h-150 xl:min-h-172 lg:items-center lg:py-16">
                {/* On a wide screen this box is over some feathers. Only its links take the pointer, so
                    that every feather still works. */}
                <div className="relative z-10 lg:pointer-events-none lg:[&_a]:pointer-events-auto">
                    {children}
                </div>
            </div>
            <MorTail
                units={units}
                learned={learned}
                fresh={fresh}
                className="mx-auto mt-6 max-w-200 lg:absolute lg:right-0 lg:bottom-0 lg:mt-0 lg:w-[63vw] lg:max-w-245 2xl:right-[max(0px,calc(50vw-56rem))]"
            />
        </section>
    );
}
