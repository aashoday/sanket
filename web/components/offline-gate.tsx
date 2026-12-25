"use client";

import { useState, useSyncExternalStore } from "react";
import { PageHeading } from "./page-heading";
import { buttonVariants } from "./ui/button";

function subscribe(onChange: () => void) {
    window.addEventListener("online", onChange);
    window.addEventListener("offline", onChange);
    return () => {
        window.removeEventListener("online", onChange);
        window.removeEventListener("offline", onChange);
    };
}

/** Unmounts when the connection returns, which also clears the retry message. */
function OfflineScreen() {
    const [retried, setRetried] = useState(false);
    return (
        <div role="alert" data-offline>
            <PageHeading>You are offline</PageHeading>
            <p className="mt-2">Your saved progress is still on this device.</p>
            <button
                type="button"
                // Reloading while offline would replace this screen with a browser error.
                onClick={() => (navigator.onLine ? window.location.reload() : setRetried(true))}
                className={`${buttonVariants()} mt-4`}
            >
                Try again
            </button>
            <p role="status" className="mt-2">
                {retried && "You are still offline."}
            </p>
        </div>
    );
}

export function OfflineGate({ children }: { children: React.ReactNode }) {
    const online = useSyncExternalStore(
        subscribe,
        () => navigator.onLine,
        () => true,
    );
    return (
        <>
            {!online && <OfflineScreen />}
            <div hidden={!online}>{children}</div>
        </>
    );
}
