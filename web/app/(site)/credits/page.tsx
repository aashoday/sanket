import type { Metadata } from "next";
import { InfoCard, InfoPage } from "@/components/info-page";

export const metadata: Metadata = { title: "Credits | Sanket" };

function Source({ href, children }: { href: string; children: React.ReactNode }) {
    return (
        <a href={href} className="underline">
            {children}
        </a>
    );
}

export default function Credits() {
    return (
        <InfoPage href="/credits" title="Credits" intro="Sanket uses the work of many people.">
            <InfoCard title="Sign videos">
                <p>
                    Sanket learned from{" "}
                    <Source href="https://zenodo.org/records/4010759">INCLUDE</Source>, a set of ISL
                    videos by AI4Bharat and IIT Madras. The signers are Deaf students of the St.
                    Louis School for the Deaf in Adyar, Chennai.
                </p>
                <p>
                    Licence:{" "}
                    <Source href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Source>.
                    We changed the videos into points of the body and hands, and trained our sign
                    checker on these points.
                </p>
                <p>
                    Paper: Sridhar, Ganesan, Kumar and Khapra,{" "}
                    <Source href="https://doi.org/10.1145/3394171.3413528">
                        INCLUDE: A Large Scale Dataset for Indian Sign Language Recognition
                    </Source>
                    , ACM Multimedia 2020.
                </p>
            </InfoCard>
            {/* Placeholder until the signers agree to be named (issue #194). */}
            <InfoCard title="Signers and reviewers">
                <p>[Names of the reviewers, with their permission. Not ready yet.]</p>
            </InfoCard>
            {/* Placeholder until the licence and the credit line are agreed (issue #148). */}
            <InfoCard title="Avatar">
                <p>[Name of the avatar creator and the licence. Not ready yet.]</p>
            </InfoCard>
            <InfoCard title="Hand and body tracking">
                <p>
                    <Source href="https://github.com/google-ai-edge/mediapipe">MediaPipe</Source> by
                    Google finds your hands and body in the video. Licence: Apache 2.0.
                </p>
            </InfoCard>
            <InfoCard title="Fonts">
                <p>
                    <Source href="https://github.com/ateliertriay/bricolage">
                        Bricolage Grotesque
                    </Source>{" "}
                    and{" "}
                    <Source href="https://github.com/googlefonts/atkinson-hyperlegible-next">
                        Atkinson Hyperlegible Next
                    </Source>{" "}
                    (made by the Braille Institute). Licence: SIL Open Font License 1.1.
                </p>
            </InfoCard>
            <InfoCard title="Open source">
                <p>
                    The code of Sanket is open source. Read it{" "}
                    <Source href="https://github.com/aashoday/sanket">on GitHub</Source>. Licence:{" "}
                    <Source href="https://github.com/aashoday/sanket/blob/main/LICENSE">
                        AGPL-3.0
                    </Source>
                    .
                </p>
            </InfoCard>
        </InfoPage>
    );
}
