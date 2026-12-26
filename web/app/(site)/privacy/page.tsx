import type { Metadata } from "next";
import { InfoSection, InfoPage } from "@/components/info-page";

export const metadata: Metadata = { title: "Privacy | Sanket" };

export default function Privacy() {
    return (
        <InfoPage
            href="/privacy"
            title="Privacy"
            intro="Your camera video stays on your device. Google gets some technical data when you use Practice."
        >
            <InfoSection title="Camera">
                <p>
                    Practice asks before it uses your camera. It records 3 seconds without sound.
                    Then the camera turns off.
                </p>
                <p>
                    Your device checks the video. Sanket does not send the video to anyone and does
                    not save it.
                </p>
            </InfoSection>
            <InfoSection title="Data that goes to Google">
                <p>
                    To find your hands and body in the video, Practice uses MediaPipe, a tool made
                    by Google. MediaPipe sends Google data about how it is used and how fast it
                    runs, for example the type of device. It does not send your video.
                </p>
                <p>
                    Read the{" "}
                    <a href="https://policies.google.com/privacy" className="underline">
                        Google privacy policy
                    </a>
                    .
                </p>
            </InfoSection>
            <InfoSection title="Your progress">
                <p>
                    You do not need an account to learn. Your progress is saved only in this
                    browser, on this device. We cannot see it.
                </p>
                <p>If you clear the data of this site in your browser, your progress is deleted.</p>
            </InfoSection>
            <InfoSection title="What our server holds">
                <p>
                    Our server holds the lessons, the signs and the avatar files. It holds nothing
                    about learners&apos; progress or videos.
                </p>
                <p>
                    Only the Sanket team signs in. The server also holds the team&apos;s accounts
                    and a list of their sign reviews.
                </p>
            </InfoSection>
        </InfoPage>
    );
}
