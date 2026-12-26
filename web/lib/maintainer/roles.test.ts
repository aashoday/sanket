import { describe, expect, it } from "vitest";

import { rolesOf, type Role, type TeamRow } from "@/lib/maintainer/roles";

describe("rolesOf", () => {
    it.each<[string, TeamRow | null, Role[]]>([
        ["a maintainer", { is_maintainer: true, is_signer: false }, ["maintainer"]],
        ["a signer", { is_maintainer: false, is_signer: true }, ["signer"]],
        ["both", { is_maintainer: true, is_signer: true }, ["maintainer", "signer"]],
        ["neither", { is_maintainer: false, is_signer: false }, []],
        ["no row", null, []],
    ])("gives the roles for %s", (_name, row, expected) => {
        expect(rolesOf(row)).toEqual(expected);
    });
});
