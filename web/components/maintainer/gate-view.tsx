import { SignInForm, type SignIn } from "@/components/maintainer/sign-in-form";
import { PageHeading } from "@/components/page-heading";
import type { Access } from "@/lib/maintainer/access";
import { SignOutButton } from "./sign-out-button";
import type { SignOut } from "@/components/maintainer/sign-out-button";

type Props = {
    access: Access;
    onSignIn: SignIn;
    onSignOut: SignOut;
    children: React.ReactNode;
};

/** Shows the maintainer pages only to the team, and says why to everyone else. */
export function GateView({ access, onSignIn, onSignOut, children }: Props) {
    const signOut = <SignOutButton onSignOut={onSignOut} />;

    switch (access.kind) {
        case "loading":
            return <p role="status">Checking your sign-in…</p>;
        case "not-set-up":
            return <PageHeading>Sign-in is not set up</PageHeading>;
        case "signed-out":
            return <SignInForm onSignIn={onSignIn} />;
        case "not-on-team":
            return (
                <div className="flex flex-col items-start gap-4">
                    <PageHeading>You are not on the team</PageHeading>
                    <p>Ask a maintainer to add your account.</p>
                    {signOut}
                </div>
            );
        case "error":
            return (
                <div className="flex flex-col items-start gap-4">
                    <PageHeading>Could not check your role</PageHeading>
                    <p>Check your connection and reload the page.</p>
                    {signOut}
                </div>
            );
        case "allowed":
            return (
                <div className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <p>Your roles: {access.roles.join(", ")}</p>
                        {signOut}
                    </div>
                    {children}
                </div>
            );
    }
}
