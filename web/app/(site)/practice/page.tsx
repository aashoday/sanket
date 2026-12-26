import type { Metadata } from "next";
import { SignPicker } from "@/components/practice/sign-picker";
import { getCourse } from "@/lib/content/course-server";
import { CHECKER_READY } from "@/lib/practice/ready";
import { practiceUnits } from "@/lib/practice/signs";

export const metadata: Metadata = { title: "Practice | Sanket" };

/** As on Learn: the server reads the course at most once an hour. */
export const revalidate = 3600;

export default async function Practice() {
    const { content } = await getCourse();
    return <SignPicker units={practiceUnits(content)} checkerReady={CHECKER_READY} />;
}
