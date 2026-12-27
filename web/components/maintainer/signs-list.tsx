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

type Task = (client: SupabaseClient, sign: Sign) => Promise<string | null>;

export function SignsList() {
    const [signs, setSigns] = useState<Sign[] | null | undefined>(undefined);
    const [roles, setRoles] = useState<Role[]>([]);
    const [rolesFailed, setRolesFailed] = useState(false);
    const [slug, setSlug] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [stale, setStale] = useState(false);
    const [error, setError] = useState<string | null>(null);
    /** A new number gives the editor the values of the saved sign. */
    const [reset, setReset] = useState(0);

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
            if (!current) return;
            if (access.kind === "allowed") setRoles(access.roles);
            else setRolesFailed(true);
        });
        return () => {
            current = false;
        };
    }, []);

    const sign = signs?.find((s) => s.slug === slug);

    const run = async (task: Task, resetEditor = false) => {
        const client = getLoginClient();
        if (!client || !sign) return;
        setBusy(true);
        const failed = await task(client, sign);
        setError(failed);
        // Read again, also after an error: the sign may have changed.
        const read = await readSigns(client);
        if (read) {
            setSigns(read);
            if (!failed && resetEditor) setReset((n) => n + 1);
        }
        setStale(!read);
        setBusy(false);
    };

    const act = (action: Action, note: string) =>
        run((client, current) => runAction(client, action, current, note));

    return (
        <>
            {rolesFailed && <p role="alert">Could not read your role. Reload the page.</p>}
            {stale && <p role="alert">Could not load the latest signs. Reload the page.</p>}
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
                    key={`${sign.slug}-${sign.status}`}
                    sign={sign}
                    roles={roles}
                    busy={busy || stale}
                    error={error}
                    onAction={act}
                />
            )}
            {sign && roles.includes("maintainer") && (
                <SignEditor
                    key={`edit-${sign.slug}-${reset}`}
                    sign={sign}
                    busy={busy || stale}
                    onSave={(changes) => run((client, s) => saveSign(client, s, changes), true)}
                    onUpload={(file) => run((client, s) => uploadClip(client, s, file))}
                    onDiscard={() => setReset((n) => n + 1)}
                />
            )}
        </>
    );
}
