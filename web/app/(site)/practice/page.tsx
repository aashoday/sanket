import type { Metadata } from "next";
import { Suspense } from "react";
import { SignPicker, SignPickerFromAddress } from "@/components/practice/sign-picker";
import { getCourse } from "@/lib/content/course-server";
import { courseOutline } from "@/lib/course-outline";
import { CHECKER_READY } from "@/lib/practice/ready";
import { practiceUnits } from "@/lib/practice/signs";

export const metadata: Metadata = {
    title: "Practice | Sanket",
    description: "Choose a sign and practise it in front of your camera.",
};
/** As on Learn: the server reads the course at most once an hour. */
export const revalidate = 3600;

export default async function Practice() {
    const { content } = await getCourse();
    const props = { units: practiceUnits(content), checkerReady: CHECKER_READY };
    const lessons = courseOutline(content).flatMap((unit) =>
        unit.lessons.map(({ id, title, signs }) => ({
            id,
            title,
            signs: signs.map(({ slug }) => slug),
        })),
    );
    // The server makes this page once for everyone, so only the browser knows the lesson.
    return (
        <Suspense fallback={<SignPicker {...props} />}>
            <SignPickerFromAddress {...props} lessons={lessons} />
        </Suspense>
    );
}
