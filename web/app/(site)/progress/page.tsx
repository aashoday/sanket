import type { Metadata } from "next";
import { PageHeading } from "@/components/page-heading";
import { ProgressDashboard } from "@/components/progress/dashboard";
import { modelUrl } from "@/lib/avatar/address";
import { getCourse } from "@/lib/content/course-server";
import { toLessonSign } from "@/lib/lesson/signs";

export const metadata: Metadata = {
    title: "Progress | Sanket",
    description: "See the signs you have learned, and save a copy of your progress.",
};
/** As on Learn: the server reads the course at most once an hour. */
export const revalidate = 3600;

export default async function Progress() {
    const { content } = await getCourse();
    return (
        <>
            <PageHeading>Progress</PageHeading>
            <ProgressDashboard signs={content.signs.map(toLessonSign)} model={modelUrl("noor")} />
        </>
    );
}
