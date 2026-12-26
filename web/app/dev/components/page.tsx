import { AlertDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ProgressRing } from "@/components/ui/progress-ring";
import { ReviewChip } from "@/components/ui/review-chip";
import { Tab, Tabs, TabsList, TabsPanel } from "@/components/ui/tabs";
import { ThemeSwitch } from "@/components/ui/theme-switch";
import { Toggle } from "@/components/ui/toggle";
import { Cues } from "./cues";

export default function Components() {
    return (
        <main className="mx-auto flex w-full max-w-md flex-col gap-4 p-4">
            <h1 className="text-3xl font-bold">Components</h1>
            <ThemeSwitch />
            <Cues />
            <Button size="lg">Next</Button>
            <Button variant="outline">Save a copy</Button>
            <Input aria-label="Search signs" placeholder="Search 48 signs" />
            <div className="flex gap-2">
                <Toggle defaultPressed>All signs</Toggle>
                <Toggle>From my lessons</Toggle>
            </div>
            <ReviewChip reviewed />
            <ReviewChip reviewed={false} />
            <Card>
                <ProgressRing value={18} max={30} label="Daily goal" />
            </Card>
            <Tabs defaultValue="about">
                <TabsList>
                    <Tab value="about">About</Tab>
                    <Tab value="limits">Limits</Tab>
                </TabsList>
                <TabsPanel value="about">About Sanket</TabsPanel>
                <TabsPanel value="limits">Sanket can be wrong.</TabsPanel>
            </Tabs>
            <AlertDialog
                trigger="Delete progress"
                title="Delete all your progress?"
                description="You cannot get it back."
                confirm="Yes, delete everything"
            />
        </main>
    );
}
