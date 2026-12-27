import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonRunner } from "@/components/lesson/lesson-runner";
import { CheckerProvider } from "@/components/practice/checker-provider";
import { StateScreen } from "@/components/state-screen";
import { buttonVariants } from "@/components/ui/button";
import { modelUrl, SIGNERS, type SignerId } from "@/lib/avatar/address";
import { clipUrl } from "@/lib/content/client";
import { getCourse } from "@/lib/content/course-server";
import { reviewChip } from "@/lib/content/rules";
import type { Content } from "@/lib/content/schema";
import { courseOutline, COURSE_UNITS } from "@/lib/course-outline";
import { MAX_SIGNS, MIN_SIGNS } from "@/lib/lesson/plan";
import { CHECKER_READY } from "@/lib/practice/ready";

export const revalidate = 3600;

export const generateStaticParams = () =>
    COURSE_UNITS.flatMap(({ lessons }) => lessons.map(({ id }) => ({ lesson: id })));

/**
 * The lesson and its signs, or null if the course has no lesson with this id. The lesson is
 * playable only if the learner can see every sign: each exercise scores what the learner saw.
 */
function findLesson(content: Content, id: string, model: string | null) {
    const lesson = content.lessons.find((item) => item.id === id);
    if (!lesson) return null;
    const signs = lesson.signs.flatMap(
        (slug) => content.signs.find((sign) => sign.slug === slug) ?? [],
    );
    // The lesson engine needs 4 to 6 signs that all exist. Content checks catch this before.
    // A sign without its avatar clip cannot be asked: its written steps would give the word away.
    const playable =
        signs.length === lesson.signs.length &&
        signs.length >= MIN_SIGNS &&
        signs.length <= MAX_SIGNS &&
        model !== null &&
        signs.every(({ clip }) => clip !== null);
    return { lesson, signs, playable };
}

async function load(params: PageProps<"/learn/[lesson]">["params"]) {
    const [{ lesson: id }, { content }] = await Promise.all([params, getCourse()]);
    const model = modelUrl("noor");
    return { content, model, found: findLesson(content, id, model) };
}

export async function generateMetadata({
    params,
}: PageProps<"/learn/[lesson]">): Promise<Metadata> {
    const { found } = await load(params);
    return { title: `${found?.lesson.title ?? "Lesson"} | Sanket` };
}

export default async function LessonPage({ params }: PageProps<"/learn/[lesson]">) {
    const { content, model, found } = await load(params);
    if (!found) notFound();
    const { lesson, signs, playable } = found;
    if (!playable) {
        return (
            <StateScreen
                mood="think"
                title={lesson.title}
                actions={
                    <Link href="/learn" className={buttonVariants({ size: "lg" })}>
                        Back to the lessons
                    </Link>
                }
            >
                <p>This lesson is not ready yet. We are working on its signs.</p>
            </StateScreen>
        );
    }
    const clips = Object.fromEntries(
        signs.flatMap(({ slug, clip }) => {
            const url = clip ? clipUrl(slug, clip.version) : null;
            return url ? [[slug, url]] : [];
        }),
    );
    const models = Object.fromEntries(
        (Object.keys(SIGNERS) as SignerId[]).map((signer) => [
            signer,
            modelUrl(signer) ?? undefined,
        ]),
    );
    const greeting = content.signs.find(({ slug }) => slug === "hello");
    const hello = greeting?.clip ? clipUrl(greeting.slug, greeting.clip.version) : null;
    return (
        <CheckerProvider>
            <LessonRunner
                units={courseOutline(content)}
                lesson={lesson}
                signs={signs}
                clips={clips}
                model={model}
                models={models}
                hello={
                    greeting && hello
                        ? { clip: hello, reviewed: reviewChip(greeting).reviewed }
                        : null
                }
                checkerReady={CHECKER_READY}
            />
        </CheckerProvider>
    );
}
