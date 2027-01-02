import type { Metadata } from "next";
import { InfoSection, InfoPage } from "@/components/info-page";
import { NOT_REVIEWED_LABEL, REVIEWED_LABEL } from "@/lib/content/rules";

export const metadata: Metadata = {
    title: "Limits | Sanket",
    description: "What Sanket cannot do, and when it can be wrong.",
};

export default function Limits() {
    return (
        <InfoPage
            href="/limits"
            title="Limits"
            intro="Sanket can be wrong. It helps you practise. It is not a test. Only a fluent signer can tell you for sure."
        >
            <InfoSection title="Single signs only">
                <p>
                    Sanket checks one sign at a time. It does not understand sentences or ISL
                    grammar.
                </p>
            </InfoSection>
            <InfoSection title="40 signs for now">
                <p>
                    The lessons have 40 signs. You can practise 33 of them with the camera. Sanket
                    made mistakes with the other 7 in our checks, so they are only in Learn.
                </p>
            </InfoSection>
            <InfoSection title="Practice can be wrong">
                <p>
                    Sanket can say that a wrong sign looks right, or that a right sign looks wrong.
                    Sometimes it says “I’m not sure”.
                </p>
                <p>
                    ISL also uses the face. Sanket does not check your facial expressions, so it
                    misses things that a fluent signer sees.
                </p>
            </InfoSection>
            <InfoSection title="Signs differ by place">
                <p>
                    Sanket learned from videos of students at one school in Chennai. People in other
                    places may use another sign for the same word. A different sign is not a wrong
                    sign.
                </p>
            </InfoSection>
            <InfoSection title="The avatar can be wrong">
                <p>
                    The avatar is a computer animation, not a person. It can make mistakes. Each
                    sign has a label:
                </p>
                <ul className="list-disc space-y-2 pl-5">
                    <li>
                        <strong>{REVIEWED_LABEL}:</strong> a fluent signer looked at this animation
                        and its steps, and approved them.
                    </li>
                    <li>
                        <strong>{NOT_REVIEWED_LABEL}:</strong> no fluent signer has approved it yet.
                        Be careful with this sign.
                    </li>
                </ul>
            </InfoSection>
            <InfoSection title="For best results">
                <p>
                    Use good light and a plain background. Be the only person on camera. Keep your
                    face and both hands in the picture.
                </p>
            </InfoSection>
        </InfoPage>
    );
}
