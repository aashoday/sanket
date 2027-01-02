import { cn } from "cn";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Feather } from "@/components/feather";
import { NoorSaysHello } from "@/components/home/noor-says-hello";
import { MorCircle, type Mood } from "@/components/mor";
import { TailHero, WIDE } from "@/components/tail-hero";
import { buttonVariants } from "@/components/ui/button";
import { modelUrl, SIGNERS, type SignerId } from "@/lib/avatar/address";
import { clipUrl } from "@/lib/content/client";
import { getCourse } from "@/lib/content/course-server";
import { reviewChip } from "@/lib/content/rules";
import { COURSE_UNITS } from "@/lib/course-outline";
import { NOT_READY } from "@/lib/practice/ready";

const HEADING = "text-4xl leading-none font-extrabold md:text-5xl";
export const metadata: Metadata = {
    title: "Sanket | Learn Indian Sign Language",
    description:
        "Short lessons for your first 40 signs in Indian Sign Language. Free, open source, no account.",
};

/** The server reads the course at most once an hour, for the clip of "Hello". */
export const revalidate = 3600;

/** The three parts of learning a sign. Mor is in each of them. */
const STEPS: { title: string; text: string; picture: string; alt: string; mood: Mood }[] = [
    {
        title: "See it",
        text: "Watch a signer. Slow the sign down and turn it around until you know it.",
        picture: "ayaan-thank-you",
        alt: "Ayaan signs “Thank you”",
        mood: "hello",
    },
    {
        title: "Choose it",
        text: "Pick the right word. A wrong answer only means one more look.",
        picture: "noor-mother",
        alt: "Noor signs “Mother”",
        mood: "think",
    },
    {
        title: "Sign it",
        text: "Sign to your camera for 3 seconds. Sanket tells you if it looks right. Your video stays on your device.",
        picture: "kiran-good-morning",
        alt: "Kiran signs “Good morning”",
        mood: "wave",
    },
];

/** In the order in which they join (`lib/avatar/cast.ts`). */
const PORTRAITS: Record<SignerId, { picture: string; alt: string }> = {
    noor: {
        picture: "noor-alright",
        alt: "Noor has long brown hair and yellow glasses, and signs “Alright”",
    },
    maya: {
        picture: "maya-baby",
        alt: "Maya has black hair with a pink streak, and signs “Baby”",
    },
    dev: {
        picture: "dev-good-afternoon",
        alt: "Dev has a beard and a light jacket, and signs “Good afternoon”",
    },
    kiran: {
        picture: "kiran-hello",
        alt: "Kiran has curly brown hair and a purple jacket, and signs “Hello”",
    },
    ayaan: {
        picture: "ayaan-how-are-you",
        alt: "Ayaan has short brown hair and a green jacket, and signs “How are you”",
    },
};

export default async function Home() {
    const { content, error } = await getCourse();
    if (error) console.warn(`Home uses the course that comes with the site. ${error}`);
    const sign = content.signs.find(({ slug }) => slug === "hello");
    const clip = sign?.clip ? clipUrl(sign.slug, sign.clip.version) : null;
    const hello = sign && clip ? { clip, reviewed: reviewChip(sign).reviewed } : null;
    return (
        <>
            <TailHero units={COURSE_UNITS}>
                <h1
                    tabIndex={-1}
                    className="max-w-[9em] lg:max-w-[5.5em] text-[clamp(2.75rem,5vw,4.25rem)] leading-[0.92] font-extrabold tracking-tight text-balance"
                >
                    Learn Indian Sign Language
                </h1>
                <p className="mt-5 max-w-[34ch] text-xl lg:max-w-[min(30ch,25vw)]">
                    Short lessons for your first 40 signs. Learn one, and Mor lights a feather.
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                    <Link href="/learn" className={buttonVariants({ size: "lg" })}>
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
            </TailHero>

            <section className={`${WIDE} bg-panel-sun text-panel-ink [--focus:var(--panel-ink)]`}>
                <NoorSaysHello model={modelUrl("noor")} hello={hello} />
            </section>

            <section className="mt-16 md:mt-20">
                <h2 className={HEADING}>Mor stays with you</h2>
                <ol className="mt-8 grid gap-10 md:grid-cols-3 md:gap-6">
                    {STEPS.map(({ title, text, picture, alt, mood }) => (
                        <li key={title}>
                            <div className="relative pb-12">
                                <Image
                                    src={`/signers/${picture}.webp`}
                                    alt={alt}
                                    width={640}
                                    height={480}
                                    unoptimized
                                    className="w-full rounded-xl"
                                />
                                <MorCircle
                                    mood={mood}
                                    className="absolute right-4 bottom-0 w-20 border-4 border-background"
                                />
                            </div>
                            <h3 className="-mt-5 pr-26 text-3xl leading-none font-extrabold">
                                {title}
                            </h3>
                            <p className="mt-3 max-w-[40ch] text-lg">{text}</p>
                        </li>
                    ))}
                </ol>
                <div className="mt-8 flex flex-wrap gap-3">
                    <Link
                        href="/learn"
                        className={buttonVariants({ variant: "outline", size: "lg" })}
                    >
                        See the lessons
                    </Link>
                    <Link
                        href="/practice"
                        className={buttonVariants({ variant: "outline", size: "lg" })}
                    >
                        Pick a sign to practise
                    </Link>
                </div>
            </section>

            <section className="mt-20">
                <h2 className={HEADING}>Five signers teach you</h2>
                <p className="mt-4 max-w-[56ch] text-lg">
                    Noor starts. One more signer joins after each of your first four lessons.
                </p>
                <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
                    {(Object.keys(SIGNERS) as SignerId[]).map((id) => (
                        <li key={id}>
                            <Image
                                src={`/signers/${PORTRAITS[id].picture}.webp`}
                                alt={PORTRAITS[id].alt}
                                width={480}
                                height={640}
                                unoptimized
                                className="w-full rounded-xl"
                            />
                            <p className="mt-3 font-heading text-2xl leading-none font-extrabold">
                                {SIGNERS[id].name}
                            </p>
                        </li>
                    ))}
                </ul>
            </section>

            <section className="mt-20">
                <h2 className={HEADING}>Your first 40 signs</h2>
                <dl className="mt-8 grid gap-x-12 gap-y-10 md:grid-cols-2">
                    {COURSE_UNITS.map(({ id, title, colour, signs }) => (
                        <div
                            key={id}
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
                                    {title}
                                </span>
                            </dt>
                            <dd className="col-start-2 text-lg">
                                {signs.map(({ word }) => word).join(", ")}
                            </dd>
                        </div>
                    ))}
                </dl>
            </section>

            <section className={`${WIDE} mt-20 -mb-4 bg-muted md:-mb-8`}>
                <div className="mx-auto grid max-w-280 items-center gap-6 px-4 py-12 md:grid-cols-[15rem_1fr] md:gap-12 md:px-8 md:py-16">
                    <MorCircle mood="think" className="w-44 md:w-60" />
                    <div>
                        <h2 className={HEADING}>Sanket can be wrong</h2>
                        <p className="mt-4 max-w-[56ch] text-lg">
                            It checks one sign at a time and does not look at your face. Only a
                            fluent signer can tell you for sure, so learn from people too.
                        </p>
                        {/* Remove this note when every lesson has its clips (#219) and the checker is on the site (#208). */}
                        <p className="mt-3 max-w-[56ch] text-lg">
                            <strong>Sanket is not finished.</strong> {NOT_READY}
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
