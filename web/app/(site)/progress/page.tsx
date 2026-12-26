import type { Metadata } from "next";
import { PageHeading } from "@/components/page-heading";
import { ProgressDashboard } from "@/components/progress/dashboard";

export const metadata: Metadata = { title: "Progress | Sanket" };

export default function Progress() {
    return (
        <>
            <PageHeading>Progress</PageHeading>
            <ProgressDashboard />
        </>
    );
}
