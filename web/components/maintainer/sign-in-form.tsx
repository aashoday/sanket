"use client";

import { useState } from "react";

import { PageHeading } from "@/components/page-heading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { attempt } from "@/lib/maintainer/attempt";

export type SignIn = (email: string, password: string) => Promise<boolean>;

export function SignInForm({ onSignIn }: { onSignIn: SignIn }) {
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);

    async function submit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setBusy(true);
        setFailed(false);
        const email = String(form.get("email"));
        const password = String(form.get("password"));
        const signedIn = await attempt(() => onSignIn(email, password));
        setFailed(!signedIn);
        setBusy(false);
    }

    return (
        <div className="mx-auto flex max-w-sm flex-col gap-4">
            <PageHeading>Maintainer sign-in</PageHeading>
            <p>Only the Sanket team signs in. You do not need an account to learn.</p>
            <form method="post" onSubmit={submit} className="flex flex-col gap-3">
                <label className="flex flex-col gap-1 font-bold">
                    Email
                    <Input name="email" type="email" autoComplete="username" required />
                </label>
                <label className="flex flex-col gap-1 font-bold">
                    Password
                    <Input
                        name="password"
                        type="password"
                        autoComplete="current-password"
                        required
                    />
                </label>
                {failed && (
                    <p role="alert" className="text-destructive">
                        Sign-in failed. Check your email, password and connection.
                    </p>
                )}
                <Button type="submit" size="lg" disabled={busy}>
                    {busy ? "Signing in…" : "Sign in"}
                </Button>
            </form>
        </div>
    );
}
