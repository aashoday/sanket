import type { Metadata } from "next";
import { InfoSection, InfoPage } from "@/components/info-page";
import { HELP_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
    title: "Privacy | Sanket",
    description:
        "Your camera video stays on your device. Read what Sanket saves and what it does not.",
};
export default function Privacy() {
    return (
        <InfoPage
            href="/privacy"
            title="Privacy"
            intro="Your camera video stays on your device. Practice sends nothing about you to anyone."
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
            <InfoSection title="The tool from Google">
                <p>
                    To find your hands and body in the video, Practice uses MediaPipe, a tool made
                    by Google. It runs on your device.
                </p>
                <p>
                    MediaPipe tries to send Google data about how it is used and how fast it runs.
                    This site does not let your browser send it. So Google gets no data from
                    Practice.
                </p>
            </InfoSection>
            <InfoSection title="Your progress">
                <p>
                    You do not need an account to learn. Your progress is saved only in this
                    browser, on this device. We cannot see it.
                </p>
                <p>
                    On the Progress page you can save a copy of your progress, load it in another
                    browser or on another device, and delete everything.
                </p>
                <p>
                    A copy is a file on your device. We do not get it. Keep it safe, because anyone
                    with the file can load your progress.
                </p>
                <p>If you clear the data of this site in your browser, your progress is deleted.</p>
            </InfoSection>
            <InfoSection title="What our server holds">
                <p>
                    Our server holds the lessons, the signs and the avatar files. It holds nothing
                    about learners&apos; progress or videos.
                </p>
                <p>
                    Your browser downloads the avatar files from this server. Supabase runs it for
                    us. Like every website, it sees the internet address of your device. We do not
                    send it anything else about you.
                </p>
                <p>
                    Only the Sanket team signs in. The server also holds the team&apos;s accounts
                    and a list of their sign reviews.
                </p>
            </InfoSection>
            <InfoSection title="If you write to us">
                <p>
                    Do you have a question about privacy? Write to{" "}
                    <a href={`mailto:${HELP_EMAIL}`} className="underline">
                        {HELP_EMAIL}
                    </a>
                    .
                </p>
                <p>
                    The Sanket team can then see your email address and your message. Zoho runs our
                    mailbox. Do not send videos of yourself or passwords.
                </p>
            </InfoSection>
        </InfoPage>
    );
}
