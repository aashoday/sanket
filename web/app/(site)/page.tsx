import { cn } from "cn";
import Image from "next/image";
import Link from "next/link";
import { Feather } from "@/components/feather";
import { MorTail } from "@/components/mor-tail";
import { buttonVariants } from "@/components/ui/button";
import { FIRST_SIGNS } from "@/lib/first-signs";

/** A panel as wide as the window. */
const WIDE = "relative left-1/2 w-screen -translate-x-1/2 overflow-hidden";

/** One lesson: three signs learned, two to go. */
function LessonFeathers() {
    return (
        <svg
            viewBox="-236 -262 472 272"
            aria-hidden="true"
            className="h-52 max-w-full md:h-64 lg:h-72 lg:self-center"
        >
            {[0, 1, 2, 3, 4].map((i) => (
                <g key={i} transform={`rotate(${(i - 2) * 30}) translate(0 -193) scale(.84)`}>
                    <Feather colour={i < 3 ? "blue" : "off"} />
                </g>
            ))}
        </svg>
    );
}

/** The guides of the Practice camera: one for the face and one for each hand. */
function CameraGuides() {
    return (
        <svg viewBox="30 18 340 254" aria-hidden="true" className="h-52 max-w-full md:h-64">
            <g fill="#fff" fillOpacity=".35" stroke="#11216b" strokeWidth="6" strokeLinecap="round">
                <g strokeDasharray="1 14">
                    <ellipse cx="200" cy="92" rx="50" ry="60" />
                    <circle cx="96" cy="206" r="54" />
                    <circle cx="304" cy="206" r="54" />
                </g>
            </g>
        </svg>
    );
}

export default function Home() {
    return (
        <>
            <section className={`${WIDE} -mt-4 bg-night text-white [--focus:#fff] md:-mt-8`}>
                <div className="mx-auto max-w-280 px-4 pt-10 md:px-8 lg:flex lg:min-h-150 xl:min-h-172 lg:items-center lg:py-16">
                    <div className="relative z-10">
                        <h1
                            tabIndex={-1}
                            className="max-w-[9em] text-[clamp(2.75rem,5vw,4.25rem)] leading-[0.92] font-extrabold tracking-tight text-balance"
                        >
                            Learn Indian Sign Language
                        </h1>
                        <p className="mt-5 max-w-[34ch] text-xl lg:max-w-[min(30ch,25vw)]">
                            Short lessons for your first 40 signs. Learn one, and Mor lights a
                            feather.
                        </p>
                        <div className="mt-7 flex flex-wrap gap-3">
                            <Link
                                href="/learn"
                                className={buttonVariants({ variant: "sun", size: "lg" })}
                            >
                                Start learning
                            </Link>
                            <Link
                                href="/practice"
                                className={buttonVariants({ variant: "clear", size: "lg" })}
                            >
                                Practise a sign
                            </Link>
                        </div>
                        <p className="mt-5">Free and open source. No account.</p>
                    </div>
                </div>
                <MorTail className="mx-auto mt-6 max-w-200 lg:absolute lg:right-0 lg:bottom-0 lg:mt-0 lg:w-[63vw] lg:max-w-245 2xl:right-[max(0px,calc(50vw-56rem))]" />
            </section>

            {/* Remove this note when Learn (#210) and Practice (#212) work. */}
            <p className="mt-8 rounded-lg border p-3">
                <strong>Sanket is not finished.</strong> Learn and Practice are not ready yet.
            </p>

            <div className="mt-8 grid gap-5 text-night [--focus:#11216b] lg:grid-cols-[7fr_5fr]">
                <section className="flex flex-col justify-between gap-6 rounded-xl bg-saffron p-6 md:flex-row md:items-end md:p-8 lg:flex-col lg:items-start">
                    <div className="lg:order-last">
                        <h2 className="text-5xl leading-none font-extrabold">Learn</h2>
                        <p className="mt-3 mb-5 max-w-[32ch] text-lg lg:max-w-[48ch]">
                            Watch a clip, slow it down and turn it around. Then choose the right
                            word.
                        </p>
                        <Link
                            href="/learn"
                            className={buttonVariants({ variant: "night", size: "lg" })}
                        >
                            See the lessons
                        </Link>
                    </div>
                    <LessonFeathers />
                </section>
                <section className="flex flex-col justify-between gap-6 rounded-xl bg-teal p-6 md:flex-row md:items-end md:p-8 lg:flex-col lg:items-start">
                    <div className="lg:order-last">
                        <h2 className="text-5xl leading-none font-extrabold">Practice</h2>
                        <p className="mt-3 mb-5 max-w-[38ch] text-lg">
                            Sign to your camera for 3 seconds. Sanket tells you if it looks right.
                            Your video stays on your device.
                        </p>
                        <Link
                            href="/practice"
                            className={buttonVariants({ variant: "night", size: "lg" })}
                        >
                            Pick a sign
                        </Link>
                    </div>
                    <CameraGuides />
                </section>
            </div>

            <section className="mt-20">
                <h2 className="text-4xl leading-none font-extrabold md:text-5xl">
                    Your first 40 signs
                </h2>
                <dl className="mt-8 grid gap-x-12 gap-y-10 md:grid-cols-2">
                    {FIRST_SIGNS.map(({ unit, colour, signs }) => (
                        <div
                            key={unit}
                            className="grid grid-cols-[3.5rem_1fr] grid-rows-[auto_1fr] gap-x-5 gap-y-2"
                        >
                            <dt className="contents">
                                <svg
                                    viewBox="-60 -78 120 312"
                                    aria-hidden="true"
                                    className="row-span-2 w-14"
                                >
                                    <Feather colour={colour} />
                                </svg>
                                <span className="font-heading text-3xl leading-none font-extrabold">
                                    {unit}
                                </span>
                            </dt>
                            <dd className="col-start-2 text-lg">{signs.join(", ")}</dd>
                        </div>
                    ))}
                </dl>
            </section>

            <section className={`${WIDE} mt-20 -mb-4 bg-muted md:-mb-8`}>
                <div className="mx-auto grid max-w-280 items-center gap-6 px-4 py-12 md:grid-cols-[15rem_1fr] md:gap-12 md:px-8 md:py-16">
                    <div className="grid size-44 place-items-center rounded-full bg-saffron md:size-60">
                        <Image
                            src="/brand/mor-think.svg"
                            alt=""
                            width={460}
                            height={400}
                            className="h-auto w-[82%]"
                        />
                    </div>
                    <div>
                        <h2 className="text-4xl leading-none font-extrabold md:text-5xl">
                            Sanket can be wrong
                        </h2>
                        <p className="mt-4 max-w-[56ch] text-lg">
                            It checks one sign at a time and does not look at your face. Only a
                            fluent signer can tell you for sure, so learn from people too.
                        </p>
                        <Link
                            href="/limits"
                            className={cn(
                                buttonVariants({ variant: "outline", size: "lg" }),
                                "mt-5",
                            )}
                        >
                            Read the limits
                        </Link>
                    </div>
                </div>
            </section>
        </>
    );
}
