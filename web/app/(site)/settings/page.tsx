import type { Metadata } from "next";
import Link from "next/link";
import { CameraStatus } from "@/components/camera-status";
import { InfoSection } from "@/components/info-page";
import { PageHeading } from "@/components/page-heading";
import { IfVibrates, SoundStatus, SoundSwitch, VibrationSwitch } from "@/components/sound-switch";
import { buttonVariants } from "@/components/ui/button";
import { ThemeSwitch } from "@/components/ui/theme-switch";

export const metadata: Metadata = { title: "Settings | Sanket" };

export default function Settings() {
    return (
        <>
            <div className="mb-8">
                <PageHeading>Settings</PageHeading>
            </div>
            <InfoSection title="Sound">
                <SoundSwitch />
                <SoundStatus />
            </InfoSection>
            <IfVibrates>
                <InfoSection title="Vibration">
                    <VibrationSwitch />
                </InfoSection>
            </IfVibrates>
            <InfoSection title="Theme">
                <ThemeSwitch />
            </InfoSection>
            <InfoSection title="Camera">
                <CameraStatus />
            </InfoSection>
            <InfoSection title="Sanket team">
                <Link href="/maintainer" className={buttonVariants({ variant: "outline" })}>
                    Maintainer area
                </Link>
            </InfoSection>
        </>
    );
}
