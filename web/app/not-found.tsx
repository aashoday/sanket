import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { buttonVariants } from "@/components/ui/button";
import SiteLayout from "./(site)/layout";

export default function NotFound() {
    return (
        <SiteLayout>
            <PageHeading>We could not find that page</PageHeading>
            <div className="mt-4 flex flex-wrap gap-3">
                <Link href="/" className={buttonVariants()}>
                    Go to Home
                </Link>
                <Link href="/learn" className={buttonVariants()}>
                    Browse lessons
                </Link>
            </div>
        </SiteLayout>
    );
}
