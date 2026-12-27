"use client";

import { useEffect, useState } from "react";

import { SignPanel } from "@/components/maintainer/sign-panel";
import { SignsView } from "@/components/maintainer/signs-view";
import { readAccess } from "@/lib/maintainer/access";
import { runAction } from "@/lib/maintainer/actions";
import { getLoginClient } from "@/lib/maintainer/client";
import type { Action } from "@/lib/maintainer/review";
import type { Role } from "@/lib/maintainer/roles";
import { readSigns, type Sign } from "@/lib/maintainer/signs";

export function SignsList() {
    const [signs, setSigns] = useState<Sign[] | null | undefined>(undefined);
    const [roles, setRoles] = useState<Role[]>([]);
    const [slug, setSlug] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        // The gate shows this only when the client exists.
        const client = getLoginClient();
        if (!client) return;
        let current = true;
        readSigns(client).then((read) => {
            if (current) setSigns(read);
        });
        client.auth.getSession().then(async ({ data }) => {
            if (!data.session) return;
            const access = await readAccess(client, data.session.user.id);
            if (current && access.kind === "allowed") setRoles(access.roles);
        });
        return () => {
            current = false;
        };
    }, []);

    const sign = signs?.find((s) => s.slug === slug);

    const act = async (action: Action, note: string) => {
        const client = getLoginClient();
        if (!client || !sign) return;
        setBusy(true);
        setError(await runAction(client, action, sign, note));
        // Read again, also after an error: the sign may have changed.
        setSigns(await readSigns(client));
        setBusy(false);
    };

    return (
        <>
            <SignsView
                signs={signs}
                onSelect={(next) => {
                    setSlug(next);
                    setError(null);
                }}
            />
            {sign && (
                <SignPanel
                    key={sign.slug}
                    sign={sign}
                    roles={roles}
                    busy={busy}
                    error={error}
                    onAction={act}
                />
            )}
        </>
    );
}
