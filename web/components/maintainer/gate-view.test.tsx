import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { GateView } from "@/components/maintainer/gate-view";
import type { Access } from "@/lib/maintainer/access";

const markup = (access: Access) =>
    renderToStaticMarkup(
        <GateView access={access} onSignIn={async () => true} onSignOut={async () => true}>
            SECRET PAGE
        </GateView>,
    );

describe("GateView", () => {
    it.each<[Access, string]>([
        [{ kind: "loading" }, "Checking your sign-in"],
        [{ kind: "not-set-up" }, "Sign-in is not set up"],
        [{ kind: "signed-out" }, "Maintainer sign-in"],
        [{ kind: "not-on-team" }, "You are not on the team"],
        [{ kind: "error" }, "Could not check your role"],
    ])("hides the page when $kind", (access, text) => {
        expect(markup(access)).toContain(text);
        expect(markup(access)).not.toContain("SECRET PAGE");
    });

    it("shows the page, the roles and sign-out to the team", () => {
        const html = markup({ kind: "allowed", roles: ["maintainer", "signer"] });
        expect(html).toContain("SECRET PAGE");
        expect(html).toContain("maintainer, signer");
        expect(html).toContain("Sign out");
    });
});
