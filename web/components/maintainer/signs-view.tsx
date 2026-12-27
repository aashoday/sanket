import { Tab, Tabs, TabsList, TabsPanel } from "@/components/ui/tabs";
import { tabCounts, type Status, type Tab as TabKey } from "@/lib/maintainer/review";
import type { Sign } from "@/lib/maintainer/signs";

const LABELS: Record<TabKey, string> = {
    all: "All",
    draft: "Draft",
    in_review: "In review",
    approved: "Approved by signer",
};
const TABS = Object.keys(LABELS) as TabKey[];
const HEADINGS = ["Sign", "Lesson", "Clip version", "Status", "Reviewer", "Updated"];

type Select = (slug: string) => void;

function SignTable({ signs, onSelect }: { signs: Sign[]; onSelect?: Select }) {
    if (signs.length === 0) return <p>No signs here.</p>;
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left">
                <thead>
                    <tr>
                        {HEADINGS.map((heading) => (
                            <th key={heading} scope="col" className="p-2">
                                {heading}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {signs.map((sign) => (
                        <tr key={sign.slug} className="border-t">
                            <th scope="row" className="p-2">
                                <button
                                    type="button"
                                    className="underline"
                                    onClick={() => onSelect?.(sign.slug)}
                                >
                                    {sign.word}
                                </button>
                            </th>
                            <td className="p-2">
                                {sign.lesson_signs.map((row) => row.lessons.title).join(", ") ||
                                    "None"}
                            </td>
                            <td className="p-2">{sign.clip_version ?? "No clip"}</td>
                            <td className="p-2">{LABELS[sign.status as Status]}</td>
                            <td className="p-2">{sign.reviewer ?? "None"}</td>
                            <td className="p-2">
                                {new Date(sign.updated_at).toLocaleDateString("en-GB")}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

/** `signs` is undefined while loading and null when the read failed. */
export function SignsView({
    signs,
    onSelect,
}: {
    signs: Sign[] | null | undefined;
    onSelect?: Select;
}) {
    if (signs === undefined) return <p role="status">Loading the signs…</p>;
    if (signs === null) {
        return <p role="alert">Could not load the signs. Check your connection and reload.</p>;
    }
    const counts = tabCounts(signs);
    return (
        <Tabs defaultValue="all">
            <TabsList>
                {TABS.map((tab) => (
                    <Tab key={tab} value={tab}>
                        {LABELS[tab]} ({counts[tab]})
                    </Tab>
                ))}
            </TabsList>
            {TABS.map((tab) => (
                <TabsPanel key={tab} value={tab}>
                    <SignTable
                        onSelect={onSelect}
                        signs={signs.filter((s) => tab === "all" || s.status === tab)}
                    />
                </TabsPanel>
            ))}
        </Tabs>
    );
}
