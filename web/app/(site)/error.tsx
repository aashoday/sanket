"use client";

import Link from "next/link";
import { StateScreen } from "@/components/state-screen";
import { buttonVariants } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
    return (
        <div role="alert">
            <StateScreen
                mood="miss"
                title="Something went wrong"
                actions={
                    <>
                        <button
                            type="button"
                            onClick={reset}
                            className={buttonVariants({ size: "lg" })}
                        >
                            Try again
                        </button>
                        <Link
                            href="/"
                            className={buttonVariants({ variant: "outline", size: "lg" })}
                        >
                            Go to Home
                        </Link>
                    </>
                }
                note={
                    <p className="mt-2">
                        If it happens again, share this code on GitHub:{" "}
                        <code className="rounded-sm bg-muted px-2 py-0.5">PAGE_LOAD_FAILED</code>
                    </p>
                }
            >
                <p>This page did not load. Your progress is safe.</p>
            </StateScreen>
        </div>
    );
}
