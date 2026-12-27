"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { attempt } from "@/lib/maintainer/attempt";

export type SignOut = () => Promise<boolean>;

export function SignOutButton({ onSignOut }: { onSignOut: SignOut }) {
    const [failed, setFailed] = useState(false);

    async function click() {
        setFailed(false);
        setFailed(!(await attempt(onSignOut)));
    }

    return (
        <div className="flex flex-col items-start gap-1">
            <Button variant="outline" onClick={click}>
                Sign out
            </Button>
            {failed && (
                <p role="alert" className="text-destructive">
                    Sign-out failed. You are still signed in. Try again.
                </p>
            )}
        </div>
    );
}
