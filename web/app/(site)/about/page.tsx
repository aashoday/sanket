import type { Metadata } from "next";
import { InfoCard, InfoPage } from "@/components/info-page";

export const metadata: Metadata = { title: "About | Sanket" };

export default function About() {
    return (
        <InfoPage
            href="/about"
            title="About Sanket"
            intro="Sanket helps you learn and practise the basics of Indian Sign Language (ISL), one sign at a time."
        >
            <InfoCard title="Learn">
                <p>
                    Short lessons with a signing avatar and a few quick questions. This demo has 4
                    units, 8 lessons and 40 signs.
                </p>
            </InfoCard>
            <InfoCard title="Practice">
                <p>
                    Choose a sign and sign it to your camera for 3 seconds. Sanket tells you if it
                    looks like that sign. You can practise 34 of the 40 signs.
                </p>
                <p>Sanket can be wrong. It helps you practise. It is not a test.</p>
            </InfoCard>
            <InfoCard title="Who makes it">
                <p>
                    A small team of students. Sanket is open source: anyone can{" "}
                    <a href="https://github.com/aashoday/sanket" className="underline">
                        read the code and suggest changes
                    </a>
                    .
                </p>
            </InfoCard>
            <InfoCard title="Learn from people too">
                <p>
                    Sanket does not replace Deaf signers and ISL teachers. If you can, join a class
                    or a Deaf community event.
                </p>
            </InfoCard>
        </InfoPage>
    );
}
