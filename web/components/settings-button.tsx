"use client";

import { Popover } from "@base-ui/react/popover";
import { Settings } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { IfVibrates, SoundStatus, SoundSwitch, VibrationSwitch } from "./sound-switch";
import { ThemeSwitch } from "./ui/theme-switch";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="flex items-center justify-between gap-4">
            {/* The group of buttons has the same name for a screen reader. */}
            <span aria-hidden="true" className="font-bold">
                {label}
            </span>
            {children}
        </div>
    );
}

/**
 * The gear in the header and at the top of a lesson. It opens on top of the page, so a lesson keeps
 * its answers. `inLesson` leaves out the link to the page with all settings, which ends the lesson.
 */
export function SettingsButton({ inLesson = false }: { inLesson?: boolean }) {
    const [open, setOpen] = useState(false);
    return (
        <Popover.Root open={open} onOpenChange={setOpen}>
            <Popover.Trigger
                render={
                    <Button variant="ghost" size="icon" aria-label="Settings" title="Settings" />
                }
            >
                <Settings aria-hidden="true" />
            </Popover.Trigger>
            <Popover.Portal>
                <Popover.Positioner
                    align="end"
                    sideOffset={8}
                    collisionPadding={8}
                    className="z-30"
                >
                    <Popover.Popup className="grid max-w-[calc(100vw-1rem)] gap-4 rounded-xl border bg-card p-4 text-foreground shadow-lg">
                        <Popover.Title className="text-xl font-extrabold">Settings</Popover.Title>
                        <Row label="Sound">
                            <SoundSwitch />
                        </Row>
                        <SoundStatus />
                        <IfVibrates>
                            <Row label="Vibration">
                                <VibrationSwitch />
                            </Row>
                        </IfVibrates>
                        <Row label="Theme">
                            <ThemeSwitch />
                        </Row>
                        {!inLesson && (
                            <Link
                                href="/settings"
                                className={buttonVariants({ variant: "outline" })}
                                onClick={() => setOpen(false)}
                            >
                                All settings
                            </Link>
                        )}
                    </Popover.Popup>
                </Popover.Positioner>
            </Popover.Portal>
        </Popover.Root>
    );
}
