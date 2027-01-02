import type { Metadata } from "next";
import Link from "next/link";
import { CameraStatus } from "@/components/camera-status";
import { InfoSection } from "@/components/info-page";
import { PageHeading } from "@/components/page-heading";
import { SoundStatus, SoundSwitch } from "@/components/sound-switch";
import { buttonVariants } from "@/components/ui/button";
import { ThemeSwitch } from "@/components/ui/theme-switch";

export const metadata: Metadata = { title: "Settings | Sanket" };

export default function Settings() {
    return (
        <>
            <PageHeading>Settings</PageHeading>
            <p className="mt-3 mb-8 text-lg md:text-xl">
                Your choices are saved only in this browser.
            </p>
            <InfoSection title="Sound and vibration">
                <SoundSwitch />
                <SoundStatus />
                <p>
                    You can learn everything without sound. Vibration shows only on a device that
                    can vibrate.
                </p>
            </InfoSection>
            <InfoSection title="Theme">
                <ThemeSwitch />
            </InfoSection>
            <InfoSection title="Camera">
                <CameraStatus />
            </InfoSection>
            <InfoSection title="Sanket team">
                <p>Only the team can sign in. You do not need an account to learn.</p>
                <Link
                    href="/maintainer"
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                    Maintainer area
                </Link>
            </InfoSection>
        </>
    );
}
