"use client";

import { AlertDialog as Dialog } from "@base-ui/react/alert-dialog";
import { useRef } from "react";
import { Button } from "@/components/ui/button";

type Props = {
    trigger: string;
    title: string;
    description: string;
    confirm: string;
    onConfirm?: () => void;
};

export function AlertDialog({ trigger, title, description, confirm, onConfirm }: Props) {
    const cancel = useRef<HTMLButtonElement>(null);
    return (
        <Dialog.Root>
            <Dialog.Trigger render={<Button variant="destructive" />}>{trigger}</Dialog.Trigger>
            <Dialog.Portal>
                <Dialog.Backdrop className="fixed inset-0 bg-black/60" />
                <Dialog.Popup
                    initialFocus={cancel}
                    className="fixed top-1/2 left-1/2 flex w-[calc(100%-2rem)] max-w-sm -translate-1/2 flex-col gap-3 rounded-xl bg-card p-6 max-h-[calc(100dvh-2rem)] overflow-y-auto"
                >
                    <Dialog.Title className="font-heading text-2xl font-bold">{title}</Dialog.Title>
                    <Dialog.Description>{description}</Dialog.Description>
                    <Dialog.Close render={<Button variant="destructive" />} onClick={onConfirm}>
                        {confirm}
                    </Dialog.Close>
                    <Dialog.Close ref={cancel} render={<Button variant="ghost" />}>
                        Cancel
                    </Dialog.Close>
                </Dialog.Popup>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
