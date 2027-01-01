"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { WhichSign } from "@/lib/lesson/plan";
import type { Random } from "@/lib/lesson/random";
import type { Answer } from "@/lib/lesson/run";
import type { LessonSign } from "@/lib/lesson/signs";
import { dueSigns } from "@/lib/progress/review";
import { answerReview, planReview, REVIEW_SIZE } from "@/lib/progress/review-session";
import { count } from "@/lib/progress/summary";
import { listWords, type FeedbackText } from "@/lib/lesson/feedback";
import { WhichSignScreen } from "../lesson/exercises";
import { FeedbackCard } from "../lesson/feedback-card";
import { useProgress } from "../progress-provider";
import { Button } from "../ui/button";
import { BOX, TITLE } from "./card";

/** The words of the list before "and N more". */
const SHOWN_WORDS = 6;

type Review = {
    questions: WhichSign[];
    /** The question on the screen. It is `questions.length` when the review is done. */
    at: number;
    /** The feedback of the question on the screen, or null while the learner chooses. */
    feedback: FeedbackText | null;
    right: number;
    xp: number;
    /** Questions skipped because their clip did not load. They save nothing. */
    skipped: number;
};

type Props = {
    /** Every sign of the course that a review can show. */
    signs: readonly LessonSign[];
    /** The address of the avatar model, or null. */
    model: string | null;
    /** Tests pass their own. The default is `Math.random`. */
    random?: Random;
};

/** The heading that gets the focus when the screen changes, so a screen reader reads it. */
function Focused({ children }: { children: React.ReactNode }) {
    const heading = useRef<HTMLHeadingElement>(null);
    useEffect(() => heading.current?.focus(), []);
    return (
        <h3 ref={heading} tabIndex={-1} className="text-2xl font-extrabold outline-none!">
            {children}
        </h3>
    );
}

/** "Signs to look at again": the due signs, and a short review of them. */
export function SignsToLookAtAgain({ signs, model, random = Math.random }: Props) {
    const { state, today, update } = useProgress();
    const bySlug = useMemo(() => new Map(signs.map((sign) => [sign.slug, sign])), [signs]);
    const word = (slug: string) => bySlug.get(slug)?.word ?? slug;
    const [review, setReview] = useState<Review | null>(null);

    const due = dueSigns(state, today)
        .map(({ slug }) => slug)
        .filter((slug) => bySlug.has(slug));
    // A review asks "Which sign is this?", so it can only ask a sign that the avatar can show.
    // Its written steps would give the word away.
    const ready = due.filter((slug) => model !== null && bySlug.get(slug)?.clip != null);
    const waiting = due.length - ready.length;

    const start = () =>
        setReview({
            questions: planReview(ready, [...bySlug.keys()], random),
            at: 0,
            feedback: null,
            right: 0,
            xp: 0,
            skipped: 0,
        });

    const answer = (given: Answer) => {
        if (!review || given.kind !== "choice") return;
        const { sign } = review.questions[review.at];
        const correct = given.choice === sign;
        let earned = 0;
        update((old) => {
            const saved = answerReview(old, sign, correct, today);
            earned = saved.earned;
            return saved.state;
        });
        const xp = `You earned ${earned} XP.`;
        const feedback: FeedbackText = correct
            ? {
                  result: "right",
                  heading: "Correct!",
                  body: `This sign is “${word(sign)}”. ${xp}`,
                  lights: null,
              }
            : {
                  result: "wrong",
                  heading: "Not this time",
                  body: `This sign is “${word(sign)}”. You chose “${word(given.choice)}”. ${xp} It comes back tomorrow.`,
                  lights: null,
              };
        setReview({
            ...review,
            feedback,
            right: review.right + (correct ? 1 : 0),
            xp: review.xp + earned,
        });
    };

    const next = () => review && setReview({ ...review, at: review.at + 1, feedback: null });
    /** The clip did not load. The sign is not saved, so it stays due. */
    const skip = () =>
        review && setReview({ ...review, at: review.at + 1, skipped: review.skipped + 1 });

    if (review && review.at < review.questions.length) {
        const question = review.questions[review.at];
        return (
            <section aria-labelledby="look-again" className={BOX}>
                <h2 id="look-again" className={TITLE}>
                    Signs to look at again
                </h2>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <Focused key={review.at}>
                        Sign {review.at + 1} of {review.questions.length}: which sign is this?
                    </Focused>
                    <Button variant="ghost" onClick={() => setReview(null)}>
                        Stop the review
                    </Button>
                </div>
                {/* The avatar takes the height that the answers leave. */}
                <div className="mt-4 flex min-h-136 flex-col gap-4">
                    <WhichSignScreen
                        key={`question-${review.at}`}
                        exercise={question}
                        signs={bySlug}
                        model={model}
                        locked={review.feedback !== null}
                        onAnswer={answer}
                        onSkip={skip}
                    />
                    {review.feedback && (
                        <FeedbackCard
                            key={`feedback-${review.at}`}
                            text={review.feedback}
                            colour="teal"
                            onContinue={next}
                        />
                    )}
                </div>
            </section>
        );
    }

    if (review) {
        return (
            <section aria-labelledby="look-again" className={BOX}>
                <h2 id="look-again" className={TITLE}>
                    Signs to look at again
                </h2>
                <div className="mt-4">
                    <Focused>Review done</Focused>
                    <p className="mt-1">
                        You looked at {count(review.questions.length - review.skipped, "sign")}{" "}
                        again and got {review.right} right. +{review.xp} XP.
                        {review.skipped > 0 &&
                            ` ${count(review.skipped, "sign")} did not load, so ${
                                review.skipped === 1 ? "it stays" : "they stay"
                            } on the list.`}
                    </p>
                    <Button size="lg" className="mt-4" onClick={() => setReview(null)}>
                        Done
                    </Button>
                </div>
            </section>
        );
    }

    const size = Math.min(ready.length, REVIEW_SIZE);
    const shown = ready.slice(0, SHOWN_WORDS).map(word);
    const more = ready.length - shown.length;
    const notReady =
        waiting === 0
            ? null
            : `${ready.length > 0 ? `${waiting} more` : count(waiting, "sign")} ${
                  waiting === 1 ? "is" : "are"
              } due, but the animation is not ready yet, so you cannot review ${
                  waiting === 1 ? "it" : "them"
              } here. ${waiting === 1 ? "It stays" : "They stay"} on this list.`;
    const words =
        more > 0
            ? `${shown.map((text) => `“${text}”`).join(", ")} and ${more} more`
            : listWords(shown);
    return (
        <section aria-labelledby="look-again" className={BOX}>
            <h2 id="look-again" className={TITLE}>
                Signs to look at again
            </h2>
            {due.length === 0 ? (
                <p className="mt-2">
                    Nothing to look at again today. A sign you learn comes back here after a few
                    days, so that you keep it.
                </p>
            ) : ready.length === 0 ? (
                <p className="mt-2">{notReady}</p>
            ) : (
                <>
                    <p className="mt-2">
                        {count(ready.length, "sign")} {ready.length === 1 ? "is" : "are"} ready to
                        look at again: {words}. Each sign you review gives 1 XP.
                    </p>
                    {notReady && <p className="mt-2">{notReady}</p>}
                    <Button size="lg" className="mt-4" onClick={start}>
                        Review {count(size, "sign")}
                    </Button>
                </>
            )}
        </section>
    );
}
