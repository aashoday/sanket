export type Role = "maintainer" | "signer";

/** The role flags of one row of the `team` table (docs/web/supabase.md, section 4). */
export type TeamRow = { is_maintainer: boolean; is_signer: boolean };

/**
 * The roles that a `team` row gives. No row, or a row with both flags false, gives none.
 * It decides only what the screen shows. The rules in the database are the real protection.
 */
export function rolesOf(row: TeamRow | null): Role[] {
    const roles: Role[] = [];
    if (row?.is_maintainer) roles.push("maintainer");
    if (row?.is_signer) roles.push("signer");
    return roles;
}
