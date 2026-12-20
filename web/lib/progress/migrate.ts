import type { Result } from "@/lib/progress/result";
import { PROGRESS_VERSION } from "@/lib/progress/state";

export type Data = Record<string, unknown>;

/** `migrations[n]` changes data of version n into data of version n + 1. */
export type Migrations = Readonly<Record<number, (data: Data) => Data>>;

/** Empty, because version 1 is the first version. Add one step here for each new version. */
export const MIGRATIONS: Migrations = {};

/**
 * Brings saved data to the current version. It does not check the shape of the data. The caller
 * does that with `progressSchema`. `migrations` and `target` are inputs, so tests can try steps.
 */
export function migrate(
    raw: unknown,
    migrations: Migrations = MIGRATIONS,
    target: number = PROGRESS_VERSION,
): Result<Data> {
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
        return { ok: false, error: "The data is not a Sanket progress object." };
    }
    let data = raw as Data;
    const found = data.version;
    if (typeof found !== "number" || !Number.isInteger(found) || found < 1) {
        return { ok: false, error: "The data has no valid version number." };
    }
    if (found > target) {
        return {
            ok: false,
            error: `The data is from a newer version of Sanket (version ${found}). Update Sanket to read it.`,
        };
    }
    let version: number = found;
    while (version < target) {
        const step = migrations[version];
        if (step === undefined) {
            return { ok: false, error: `Sanket cannot read data of version ${version}.` };
        }
        data = { ...step(data), version: version + 1 };
        version += 1;
    }
    return { ok: true, value: data };
}
