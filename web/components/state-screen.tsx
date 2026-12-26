import { MorCircle, type Mood } from "./mor";
import { PageHeading } from "./page-heading";

type Props = {
    mood: Mood;
    title: string;
    /** What happened, in one or two short sentences. */
    children: React.ReactNode;
    /** The buttons and links: what the learner can do now. */
    actions: React.ReactNode;
    /** Smaller text under the buttons. */
    note?: React.ReactNode;
};

/** A page that has no content to show: an error, no connection, or a wrong address. */
export function StateScreen({ mood, title, children, actions, note }: Props) {
    return (
        <div className="flex min-h-120 flex-col items-center justify-center gap-4 py-6 text-center">
            <MorCircle mood={mood} animated className="mb-2 w-44 md:w-60" />
            <PageHeading>{title}</PageHeading>
            <div className="max-w-[46ch] text-lg md:text-xl">{children}</div>
            <div className="mt-2 flex flex-wrap justify-center gap-3">{actions}</div>
            {note}
        </div>
    );
}
