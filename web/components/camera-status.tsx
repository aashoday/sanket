"use client";

import { useEffect, useState } from "react";

const TEXTS = {
    granted: "The camera is allowed. Practice can use it when you press “Turn on camera”.",
    prompt: "Your browser will ask you when you press “Turn on camera” in Practice.",
    denied: "The camera is blocked for this website, so Practice cannot check your signs.",
    // Not every browser tells a website about the camera.
    unknown: "Your browser does not tell us if the camera is allowed. Practice will ask you.",
};

/** Shows if the browser lets this site use the camera. Only the browser can change it. */
export function CameraStatus() {
    const [state, setState] = useState<keyof typeof TEXTS | null>(null);
    useEffect(() => {
        let permission: PermissionStatus | undefined;
        let gone = false;
        const show = () => setState(permission?.state ?? "unknown");
        async function ask() {
            try {
                permission = await navigator.permissions.query({ name: "camera" });
            } catch {}
            if (gone) return;
            show();
            permission?.addEventListener("change", show);
        }
        void ask();
        return () => {
            gone = true;
            permission?.removeEventListener("change", show);
        };
    }, []);
    return (
        <>
            <p role="status">{state ? TEXTS[state] : "Checking the camera…"}</p>
            <p>
                A website cannot change this. To allow or block the camera, click the icon next to
                the web address and find <strong>Camera</strong>.
            </p>
        </>
    );
}
