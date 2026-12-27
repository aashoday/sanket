"use client";

import { useEffect, useState } from "react";

import { SignsView } from "@/components/maintainer/signs-view";
import { getLoginClient } from "@/lib/maintainer/client";
import { readSigns, type Sign } from "@/lib/maintainer/signs";

export function SignsList() {
    const [signs, setSigns] = useState<Sign[] | null | undefined>(undefined);

    useEffect(() => {
        // The gate shows this only when the client exists.
        const client = getLoginClient();
        if (!client) return;
        let current = true;
        readSigns(client).then((read) => {
            if (current) setSigns(read);
        });
        return () => {
            current = false;
        };
    }, []);

    return <SignsView signs={signs} />;
}
