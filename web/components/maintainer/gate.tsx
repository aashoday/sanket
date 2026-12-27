"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { GateView } from "@/components/maintainer/gate-view";
import { readAccess, type Access } from "@/lib/maintainer/access";
import { getLoginClient } from "@/lib/maintainer/client";

const subscribe = () => () => {};

export function MaintainerGate({ children }: { children: React.ReactNode }) {
    // undefined while the server renders the page, so that no client is made there.
    const client = useSyncExternalStore(subscribe, getLoginClient, () => undefined);
    // undefined until the stored session is read, null when signed out.
    const [userId, setUserId] = useState<string | null | undefined>(undefined);
    const [read, setRead] = useState<{ userId: string; access: Access } | null>(null);

    useEffect(() => {
        if (!client) return;
        // Do not call Supabase inside this callback: it can lock the client.
        const { data } = client.auth.onAuthStateChange((_event, session) => {
            setUserId(session?.user.id ?? null);
            if (!session) setRead(null);
        });
        return () => data.subscription.unsubscribe();
    }, [client]);

    useEffect(() => {
        if (!client || !userId) return;
        let current = true;
        readAccess(client, userId).then((access) => {
            if (current) setRead({ userId, access });
        });
        return () => {
            current = false;
        };
    }, [client, userId]);

    let access: Access = { kind: "loading" };
    if (client === null) access = { kind: "not-set-up" };
    else if (userId === null) access = { kind: "signed-out" };
    else if (read && read.userId === userId) access = read.access;

    return (
        <GateView
            access={access}
            onSignIn={async (email, password) => {
                if (!client) return false;
                const { error } = await client.auth.signInWithPassword({ email, password });
                return !error;
            }}
            onSignOut={async () => {
                if (!client) return false;
                const { error } = await client.auth.signOut({ scope: "local" });
                return !error;
            }}
        >
            {children}
        </GateView>
    );
}
