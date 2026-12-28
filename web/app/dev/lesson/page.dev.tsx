import type { Metadata } from "next";
import { BUNDLED_COURSE } from "@/lib/content/client";
import { LessonDemo } from "./demo";

export const metadata: Metadata = { title: "Lesson screens | Sanket" };

/** The feedback and "Lesson complete", for a review. It runs a real lesson and saves nothing. */
export default function LessonScreens() {
    return <LessonDemo lessons={BUNDLED_COURSE.lessons} signs={BUNDLED_COURSE.signs} />;
}
