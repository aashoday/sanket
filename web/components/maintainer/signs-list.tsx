"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

import { SignAvatar } from "@/components/maintainer/sign-avatar";
import { SignEditor } from "@/components/maintainer/sign-editor";
import { SignPanel } from "@/components/maintainer/sign-panel";
import { SignsView } from "@/components/maintainer/signs-view";
import { readAccess } from "@/lib/maintainer/access";
import { runAction } from "@/lib/maintainer/actions";
import { getLoginClient } from "@/lib/maintainer/client";
import { saveSign, uploadClip } from "@/lib/maintainer/edit";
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

    const run = async (task: (client: SupabaseClient, sign: Sign) => Promise<string | null>) => {
        const client = getLoginClient();
        if (!client || !sign) return;
        setBusy(true);
        setError(await task(client, sign));
        // Read again, also after an error: the sign may have changed.
        setSigns(await readSigns(client));
        setBusy(false);
    };

    const act = (action: Action, note: string) =>
        run((client, current) => runAction(client, action, current, note));

    return (
        <>
            <SignsView
                signs={signs}
                onSelect={(next) => {
                    if (busy) return;
                    setSlug(next);
                    setError(null);
                }}
            />
            {sign && <SignAvatar key={`avatar-${sign.slug}-${sign.clip_version}`} sign={sign} />}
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
            {sign && roles.includes("maintainer") && (
                <SignEditor
                    key={JSON.stringify([
                        sign.slug,
                        sign.word,
                        sign.steps,
                        sign.regional_note,
                        sign.include_class,
                        sign.practice,
                    ])}
                    sign={sign}
                    busy={busy}
                    onSave={(changes) => run((client, s) => saveSign(client, s, changes))}
                    onUpload={(file) => run((client, s) => uploadClip(client, s, file))}
                />
            )}
        </>
    );
}
