import type { Metadata } from "next";
import { InfoSection, InfoPage } from "@/components/info-page";
import { HELP_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
    title: "About | Sanket",
    description: "What Sanket is, who makes it, and how it helps you learn Indian Sign Language.",
};

export default function About() {
    return (
        <InfoPage
            href="/about"
            title="About Sanket"
            intro="Sanket helps you learn and practise the basics of Indian Sign Language (ISL), one sign at a time."
        >
            <InfoSection title="Learn">
                <p>
                    Short lessons with a signing avatar and a few quick questions. This demo has 4
                    units, 8 lessons and 40 signs.
                </p>
            </InfoSection>
            <InfoSection title="Practice">
                <p>
                    Choose a sign and sign it to your camera for 3 seconds. Sanket tells you if it
                    looks like that sign. You can practise 33 of the 40 signs.
                </p>
                <p>Sanket can be wrong. It helps you practise. It is not a test.</p>
            </InfoSection>
            <InfoSection title="Who makes it">
                <p>
                    A small team of students. Sanket is open source: anyone can{" "}
                    <a href="https://github.com/aashoday/sanket" className="underline">
                        read the code and suggest changes
                    </a>
                    .
                </p>
            </InfoSection>
            <InfoSection title="Learn from people too">
                <p>
                    Sanket does not replace Deaf signers and ISL teachers. If you can, join a class
                    or a Deaf community event.
                </p>
            </InfoSection>
            <InfoSection title="Contact">
                <p>
                    Do you have a question, or is something wrong? Write to{" "}
                    <a href={`mailto:${HELP_EMAIL}`} className="underline">
                        {HELP_EMAIL}
                    </a>
                    .
                </p>
            </InfoSection>
        </InfoPage>
    );
}
