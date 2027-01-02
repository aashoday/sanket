import type { Metadata } from "next";
import { CourseMap } from "@/components/learn/course-map";
import type { LoadedCourse } from "@/lib/content/client";
import { getCourse } from "@/lib/content/course-server";
import { reviewChip } from "@/lib/content/rules";
import { courseOutline } from "@/lib/course-outline";

export const metadata: Metadata = {
    title: "Learn | Sanket",
    description: "Short lessons for your first 40 signs in Indian Sign Language.",
};

/**
 * The server reads the course at most once an hour. So the lessons are in the first HTML, and the
 * browser of the learner never asks Supabase for them.
 */
export const revalidate = 3600;

/** The lessons in which a signer approved every sign. */
function reviewedLessons({ lessons, signs }: LoadedCourse["content"]): string[] {
    const reviewed = new Set(
        signs.filter((sign) => reviewChip(sign).reviewed).map(({ slug }) => slug),
    );
    return lessons
        .filter((lesson) => lesson.signs.every((slug) => reviewed.has(slug)))
        .map(({ id }) => id);
}

export default async function Learn() {
    const { content, source, error } = await getCourse();
    if (error) console.warn(`Learn uses the course that comes with the site. ${error}`);
    return (
        <CourseMap
            units={courseOutline(content)}
            reviewed={reviewedLessons(content)}
            source={source}
        />
    );
}
