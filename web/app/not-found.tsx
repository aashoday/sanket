import Link from "next/link";
import { StateScreen } from "@/components/state-screen";
import { buttonVariants } from "@/components/ui/button";
import SiteLayout from "./(site)/layout";

export default function NotFound() {
    return (
        <SiteLayout>
            <StateScreen
                mood="think"
                title="We could not find that page"
                actions={
                    <>
                        <Link href="/" className={buttonVariants({ size: "lg" })}>
                            Go to Home
                        </Link>
                        <Link
                            href="/learn"
                            className={buttonVariants({ variant: "outline", size: "lg" })}
                        >
                            Browse lessons
                        </Link>
                    </>
                }
            >
                <p>The address may be wrong, or the page may have moved.</p>
            </StateScreen>
        </SiteLayout>
    );
}
