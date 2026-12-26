"use client";

import { useState, useSyncExternalStore } from "react";
import { StateScreen } from "./state-screen";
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
            <StateScreen
                mood="sleep"
                title="You are offline"
                actions={
                    <button
                        type="button"
                        // Reloading while offline would replace this screen with a browser error.
                        onClick={() =>
                            navigator.onLine ? window.location.reload() : setRetried(true)
                        }
                        className={buttonVariants({ size: "lg" })}
                    >
                        Try again
                    </button>
                }
                note={<p role="status">{retried && "You are still offline."}</p>}
            >
                <p>Your saved progress is still on this device.</p>
            </StateScreen>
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
