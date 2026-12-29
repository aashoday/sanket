import type { Metadata } from "next";
import { InfoSection, InfoPage } from "@/components/info-page";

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
            <InfoSection title="Sign videos">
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
                    checker on these points. Our avatars copy the movement of the body, the hands
                    and the face.
                </p>
                <p>
                    Paper: Sridhar, Ganesan, Kumar and Khapra,{" "}
                    <Source href="https://doi.org/10.1145/3394171.3413528">
                        INCLUDE: A Large Scale Dataset for Indian Sign Language Recognition
                    </Source>
                    , ACM Multimedia 2020.
                </p>
            </InfoSection>
            {/* Change this when a signer approves the first sign (issue #194). */}
            <InfoSection title="Signers and reviewers">
                <p>
                    No signer has reviewed these signs yet. We will name reviewers here, with their
                    permission.
                </p>
            </InfoSection>
            <InfoSection title="Avatars">
                <p>
                    Noor, Maya, Dev, Kiran and Ayaan are made for Sanket by Aashoday, with the help
                    of an AI assistant. They are not real people. Licence:{" "}
                    <Source href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Source>.
                </p>
                <p>
                    The movement of each sign comes from a video of INCLUDE (see “Sign videos”). We
                    changed it to fit the avatars.{" "}
                    <Source href="https://github.com/aashoday/sanket/blob/main/docs/web/avatar-licence.md">
                        Read how to give credit
                    </Source>
                    .
                </p>
            </InfoSection>
            <InfoSection title="Hand and body tracking">
                <p>
                    <Source href="https://github.com/google-ai-edge/mediapipe">MediaPipe</Source> by
                    Google finds your hands and body in the video. Licence: Apache 2.0.
                </p>
            </InfoSection>
            <InfoSection title="Fonts">
                <p>
                    <Source href="https://github.com/EkType/Anek">Anek Latin</Source> and{" "}
                    <Source href="https://github.com/googlefonts/atkinson-hyperlegible-next">
                        Atkinson Hyperlegible Next
                    </Source>{" "}
                    (made by the Braille Institute). Licence: SIL Open Font License 1.1.
                </p>
            </InfoSection>
            <InfoSection title="Open source">
                <p>
                    The code of Sanket is open source. Read it{" "}
                    <Source href="https://github.com/aashoday/sanket">on GitHub</Source>. Licence:{" "}
                    <Source href="https://github.com/aashoday/sanket/blob/main/LICENSE">
                        AGPL-3.0
                    </Source>
                    .
                </p>
            </InfoSection>
        </InfoPage>
    );
}
