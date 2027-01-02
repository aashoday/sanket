"use client";

import { createElement, useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { errorState } from "@/lib/capture/controller";

/** The camera button that new Chrome versions draw themselves. Other browsers do not have it. */
type CameraElement = HTMLElement & {
    track?: MediaStreamTrack | null;
    stream?: MediaStream | null;
};

const NOTES = {
    blocked: "Your browser blocks the camera. Allow it next to the web address.",
    "no-camera": "No camera found.",
    failed: "The camera did not start. Close other apps that use it, and try again.",
};

/** Not every browser tells a website about the camera. Then the answer is null. */
async function findPermission(): Promise<PermissionStatus | null> {
    try {
        return await navigator.permissions.query({ name: "camera" });
    } catch {
        return null;
    }
}

/**
 * The browser starts the camera after the permission, and can do so after the page already knows about
 * the permission. So this stays in the page, `hidden`, and its listener is never removed: a camera
 * that starts late must stop too. `createElement`, because TypeScript does not know `<camera>` yet.
 */
function BrowserCameraButton({ hidden, onAllowed }: { hidden: boolean; onAllowed: () => void }) {
    // Made once, so that React does not add the listeners again in each render.
    const [listen] = useState(() => (button: CameraElement | null) => {
        const allowed = () => {
            button?.track?.stop();
            button?.stream?.getTracks().forEach((track) => track.stop());
            onAllowed();
        };
        // The draft of the W3C says "track". Another description of Chrome says "stream".
        button?.addEventListener("track", allowed);
        button?.addEventListener("stream", allowed);
    });
    return createElement("camera", {
        className: hidden ? "sr-only" : buttonVariants({ variant: "outline" }),
        inert: hidden,
        ref: listen,
    });
}

/**
 * Turns the camera on for Practice. "Turn on" opens the pop-up of the browser. After a block a page
 * cannot open it again with its own button, but the `<camera>` button of new Chrome versions can.
 * `<usermedia>` is no choice here, because it also asks for the microphone.
 */
export function CameraStatus() {
    const [state, setState] = useState<PermissionState>("prompt");
    const [note, setNote] = useState<keyof typeof NOTES | null>(null);
    const box = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let permission: PermissionStatus | null = null;
        let gone = false;
        const show = () => {
            if (!permission) return;
            setState(permission.state);
            setNote(null);
        };
        void findPermission().then((found) => {
            if (gone) return;
            permission = found;
            // A learner who was faster than this answer has already turned the camera on.
            if (found) setState((now) => (now === "granted" ? now : found.state));
            permission?.addEventListener("change", show);
        });
        return () => {
            gone = true;
            permission?.removeEventListener("change", show);
        };
    }, []);

    function allowed() {
        setState("granted");
        setNote(null);
        // The button goes away, so the keyboard focus needs a new place.
        box.current?.focus({ preventScroll: true });
    }

    async function turnOn() {
        setNote(null);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true });
            // This is only for the permission. Practice starts the camera when it needs it.
            stream.getTracks().forEach((track) => track.stop());
            allowed();
        } catch (error) {
            const reason = errorState(error);
            const now = (await findPermission())?.state;
            if (now) setState(now);
            // A closed pop-up is not a block. The button stays, and asks again on the next tap.
            if (reason !== "blocked" || now !== "prompt") setNote(reason);
        }
    }

    const askAgain = state === "denied" && "HTMLCameraElement" in window;
    const [asked, setAsked] = useState(false);
    if (askAgain && !asked) setAsked(true);
    return (
        <div ref={box} role="status" tabIndex={-1} className="grid justify-items-start gap-3">
            {state === "granted" ? (
                <p className={buttonVariants({ variant: "chosen" })}>Camera is on</p>
            ) : (
                !askAgain && (
                    <Button variant="outline" onClick={() => void turnOn()}>
                        Turn on
                    </Button>
                )
            )}
            {asked && <BrowserCameraButton hidden={!askAgain} onAllowed={allowed} />}
            {note && !askAgain && <p>{NOTES[note]}</p>}
        </div>
    );
}
