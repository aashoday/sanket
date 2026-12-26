import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StateScreen } from "@/components/state-screen";
import { buttonVariants } from "@/components/ui/button";
import { getCourse } from "@/lib/content/course-server";
import { courseOutline, COURSE_UNITS } from "@/lib/course-outline";

export const revalidate = 3600;

export const generateStaticParams = () =>
    COURSE_UNITS.flatMap(({ lessons }) => lessons.map(({ id }) => ({ lesson: id })));

async function findLesson(params: PageProps<"/learn/[lesson]">["params"]) {
    const [{ lesson: id }, { content }] = await Promise.all([params, getCourse()]);
    return courseOutline(content)
        .flatMap(({ lessons }) => lessons)
        .find((lesson) => lesson.id === id);
}

export async function generateMetadata({
    params,
}: PageProps<"/learn/[lesson]">): Promise<Metadata> {
    const lesson = await findLesson(params);
    return { title: `${lesson?.title ?? "Lesson"} | Sanket` };
}

/** #210 puts the exercises here. */
export default async function Lesson({ params }: PageProps<"/learn/[lesson]">) {
    const lesson = await findLesson(params);
    if (!lesson) notFound();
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
            <p>This lesson is not ready yet. We are building it now.</p>
            <p className="mt-2">
                It will have these signs: {lesson.signs.map(({ word }) => word).join(", ")}.
            </p>
        </StateScreen>
    );
}
