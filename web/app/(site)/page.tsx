import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Follow } from "@/components/home/follow";
import { Gather } from "@/components/home/gather";
import { Hand } from "@/components/home/hand";
import { Quiz } from "@/components/home/quiz";
import styles from "@/components/home/story.module.css";
import { Wake } from "@/components/home/wake";
import { MorCircle, MorFigure } from "@/components/mor";
import { buttonVariants } from "@/components/ui/button";
import { Wordmark } from "@/components/wordmark";
import { modelUrl, SIGNERS, type SignerId } from "@/lib/avatar/address";
import { clipUrl } from "@/lib/content/client";
import { getCourse } from "@/lib/content/course-server";
import { COURSE_UNITS } from "@/lib/course-outline";
import { readyAnswer, reviewAnswer } from "@/lib/home-answers";
import { CHECKER_READY } from "@/lib/practice/ready";

/** The server reads the course at most once an hour, for the clips and for what is ready. */
export const revalidate = 3600;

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

/** The signers with a dark background. */
const LIGHT_NAME: ReadonlySet<SignerId> = new Set(["noor", "maya"]);

export default async function Home() {
    const { content, error } = await getCourse();
    if (error) console.warn(`Home uses the course that comes with the site. ${error}`);
    const clip = (slug: string) => {
        const version = content.signs.find((sign) => sign.slug === slug)?.clip?.version;
        return version === undefined ? null : clipUrl(slug, version);
    };
    const questions = [
        ["Is it free?", "Yes. It is open source, and you do not need an account."],
        ["Do I need a camera?", "Only to check your own signing. The lessons work without one."],
        [
            "Can Sanket be wrong?",
            "Yes. It checks one sign at a time and does not look at your face. Only a fluent signer can tell you for sure.",
        ],
        ["Has a signer checked the signs?", reviewAnswer(content)],
        ["What is ready today?", readyAnswer(content, CHECKER_READY)],
    ];
    return (
        <div data-story className={styles.story}>
            <Follow />
            <Wake />
            <Hand model={modelUrl("noor")} clip={clip("hello")} />
            <Quiz model={modelUrl("ayaan")} clip={clip("thank-you")} />
            <Gather units={COURSE_UNITS} />

            <section data-mood="cheer" className={styles.signers}>
                <h2 id="signers" className="px-5">
                    Five signers teach you.
                </h2>
                {/* On a phone the list scrolls to the side, so the keyboard must reach it. */}
                <ul tabIndex={0} aria-labelledby="signers" className={styles.people}>
                    {(Object.keys(SIGNERS) as SignerId[]).map((id) => (
                        <li
                            key={id}
                            style={{
                                background: SIGNERS[id].background,
                                color: LIGHT_NAME.has(id) ? "#fff" : undefined,
                            }}
                        >
                            <Image
                                src={`/signers/${PORTRAITS[id].picture}.webp`}
                                alt={PORTRAITS[id].alt}
                                width={480}
                                height={640}
                                unoptimized
                            />
                            <p>{SIGNERS[id].name}</p>
                        </li>
                    ))}
                </ul>
            </section>

            <section data-mood="think" className={styles.questions}>
                <div className={styles.columns}>
                    <div>
                        <h2>Questions</h2>
                        <MorCircle
                            mood="think"
                            className={`${styles.thinker} mt-10 w-80 max-w-4/5`}
                        />
                    </div>
                    <div>
                        {questions.map(([question, answer], i) => (
                            <details key={question} name="question" open={i === 0}>
                                <summary>
                                    {question}
                                    <Plus aria-hidden="true" strokeWidth={3} />
                                </summary>
                                <p>{answer}</p>
                            </details>
                        ))}
                    </div>
                </div>
            </section>

            <section data-mood="cheer" className={styles.end}>
                <div>
                    <h2 className="max-w-[9em]">Your first sign is “Hello”.</h2>
                    <Link
                        href="/learn/greetings-1"
                        className={buttonVariants({
                            size: "lg",
                            className: "rounded-full bg-[#101a3c] text-white hover:bg-[#101a3c]/85",
                        })}
                    >
                        Learn it now
                    </Link>
                </div>
                <div className={styles.name}>
                    <svg viewBox="-34 -14 460 420" aria-hidden="true" className={styles.sitting}>
                        <MorFigure mood="cheer" />
                    </svg>
                    <Wordmark className="block w-full" />
                </div>
            </section>
        </div>
    );
}
