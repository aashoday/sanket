"use client";

import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { buttonVariants } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
    return (
        <div role="alert">
            <PageHeading>Something went wrong</PageHeading>
            <p className="mt-2">This page did not load. Your progress is safe.</p>
            <p className="mt-2">
                Error code: <code>PAGE_LOAD_FAILED</code>
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" onClick={reset} className={buttonVariants()}>
                    Try again
                </button>
                <Link href="/" className={buttonVariants()}>
                    Go to Home
                </Link>
            </div>
        </div>
    );
}
