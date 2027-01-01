"use client";

import { AlertDialog as Dialog } from "@base-ui/react/alert-dialog";
import { useRef } from "react";
import { Button } from "@/components/ui/button";

type Props = {
    /** The button that opens the dialog. Leave it out and use `open` to open it from code. */
    trigger?: string;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    title: string;
    description: React.ReactNode;
    confirm: string;
    onConfirm?: () => void;
    /** True for something that the learner cannot get back. */
    danger?: boolean;
    /** The button that changes nothing. */
    cancel?: string;
    /** More choices, between the confirm button and Cancel. */
    children?: React.ReactNode;
};

export function AlertDialog({
    trigger,
    open,
    onOpenChange,
    title,
    description,
    confirm,
    onConfirm,
    danger = true,
    cancel = "Cancel",
    children,
}: Props) {
    const stay = useRef<HTMLButtonElement>(null);
    return (
        <Dialog.Root open={open} onOpenChange={onOpenChange}>
            {trigger && (
                <Dialog.Trigger render={<Button variant="destructive" size="lg" />}>
                    {trigger}
                </Dialog.Trigger>
            )}
            <Dialog.Portal>
                <Dialog.Backdrop className="fixed inset-0 z-30 bg-[#070a14]/72 transition-opacity duration-200 data-starting-style:opacity-0" />
                <Dialog.Popup
                    initialFocus={stay}
                    className="fixed top-1/2 left-1/2 z-30 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-120 -translate-1/2 flex-col gap-3 overflow-y-auto rounded-xl bg-card p-6 transition-[opacity,translate,scale] duration-240 ease-out data-starting-style:-translate-y-[calc(50%-14px)] data-starting-style:scale-97 data-starting-style:opacity-0 md:p-8"
                >
                    <Dialog.Title className="font-heading text-3xl leading-tight font-extrabold">
                        {title}
                    </Dialog.Title>
                    <Dialog.Description render={<div />} className="mb-2 space-y-3">
                        {description}
                    </Dialog.Description>
                    <Dialog.Close
                        render={<Button variant={danger ? "danger" : "default"} size="lg" />}
                        onClick={onConfirm}
                    >
                        {confirm}
                    </Dialog.Close>
                    {children}
                    <Dialog.Close ref={stay} render={<Button variant="outline" size="lg" />}>
                        {cancel}
                    </Dialog.Close>
                </Dialog.Popup>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
