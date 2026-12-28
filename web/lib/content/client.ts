import { createClient } from "@supabase/supabase-js";

import course from "@/content/course.json";
import { validateContent } from "@/lib/content/rules";
import { contentSchema, SLUG_PATTERN, type Content } from "@/lib/content/schema";
import { z } from "@/lib/zod";

/**
 * The columns of `signs` that anyone may read. `select=*` is refused on purpose, because
 * `reviewer_id` is private (docs/web/supabase.md, section 6).
 */
export const SIGN_COLUMNS =
    "slug,word,include_class,practice,steps,clip_file,clip_version,regional_note,status,reviewer,updated_at";

export type CourseResult = { ok: true; value: Content } | { ok: false; error: string };

/** Where the course came from, so that the page can say it. */
export type CourseSource = "remote" | "bundled";

export type LoadedCourse = {
    content: Content;
    source: CourseSource;
    /** Why the remote course was not used. It is null when `source` is `remote`. */
    error: string | null;
};

export type ClientOptions = {
    /** Default: NEXT_PUBLIC_SUPABASE_URL. */
    url?: string;
    /** The publishable key. Default: NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. */
    key?: string;
    /** Default: the global fetch. Tests pass their own. */
    fetch?: typeof fetch;
    /**
     * Try a request again after a network error (3 more times, after 1, 2 and 4 s). Default
     * true. Tests turn it off.
     */
    retry?: boolean;
    /** Give up on the remote course after this many ms, all requests together. Default 10000. */
    timeoutMs?: number;
    /** Rows read in one request. Default 1000, the most that Supabase sends. Tests use less. */
    pageSize?: number;
};

/** The most rows that the Supabase API sends in one response. */
export const PAGE_SIZE = 1000;

const unitRow = z.object({ id: z.string(), title: z.string(), position: z.number() });
const lessonRow = z.object({
    id: z.string(),
    unit_id: z.string(),
    title: z.string(),
    position: z.number(),
});
const linkRow = z.object({ lesson_id: z.string(), sign_slug: z.string(), position: z.number() });
const signRow = z.object({
    slug: z.string(),
    word: z.string(),
    include_class: z.string().nullable(),
    practice: z.boolean(),
    steps: z.array(z.string()),
    clip_file: z.string().nullable(),
    clip_version: z.number().nullable(),
    regional_note: z.string().nullable(),
    status: z.string(),
    reviewer: z.string().nullable(),
    updated_at: z.string(),
});

export type CourseRows = {
    units: z.infer<typeof unitRow>[];
    lessons: z.infer<typeof lessonRow>[];
    links: z.infer<typeof linkRow>[];
    signs: z.infer<typeof signRow>[];
};

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;

/** The UTC day of a timestamp, as YYYY-MM-DD, or null if it is not a time. */
function utcDay(timestamp: string): string | null {
    const time = new Date(timestamp);
    return Number.isNaN(time.getTime()) ? null : time.toISOString().slice(0, 10);
}

/**
 * Turns the rows of the four tables into the shape of `Content`. Units are in the order of
 * `position`, the lessons of a unit too, and the signs of a lesson in the order of
 * `lesson_signs.position`. Lessons follow their units. Signs are in the order of the rows.
 * It does not check the content: `validateContent` does that.
 */
export function buildContent(
    rows: CourseRows,
): { ok: true; value: unknown } | { ok: false; error: string } {
    const units = [...rows.units].sort(byPosition);
    const unitIds = new Set(units.map((unit) => unit.id));
    for (const lesson of rows.lessons) {
        if (!unitIds.has(lesson.unit_id)) {
            return {
                ok: false,
                error: `Lesson "${lesson.id}" is in unit "${lesson.unit_id}", which is missing.`,
            };
        }
    }
    const lessonIds = new Set(rows.lessons.map((lesson) => lesson.id));
    for (const link of rows.links) {
        if (!lessonIds.has(link.lesson_id)) {
            return {
                ok: false,
                error: `Sign "${link.sign_slug}" is in lesson "${link.lesson_id}", which is missing.`,
            };
        }
    }

    const lessons = units.flatMap((unit) =>
        rows.lessons.filter((lesson) => lesson.unit_id === unit.id).sort(byPosition),
    );
    const signs = [];
    for (const row of rows.signs) {
        const updated = utcDay(row.updated_at);
        if (updated === null) {
            return {
                ok: false,
                error: `Sign "${row.slug}" has no valid updated_at: "${row.updated_at}".`,
            };
        }
        signs.push({
            slug: row.slug,
            word: row.word,
            includeClass: row.include_class,
            practice: row.practice,
            steps: row.steps,
            clip:
                row.clip_file === null || row.clip_version === null
                    ? null
                    : { file: row.clip_file, version: row.clip_version },
            regionalNote: row.regional_note,
            status: row.status,
            reviewer: row.reviewer,
            updated,
        });
    }
    return {
        ok: true,
        value: {
            units: units.map((unit) => ({
                id: unit.id,
                title: unit.title,
                lessons: lessons
                    .filter((lesson) => lesson.unit_id === unit.id)
                    .map((lesson) => lesson.id),
            })),
            lessons: lessons.map((lesson) => ({
                id: lesson.id,
                title: lesson.title,
                signs: rows.links
                    .filter((link) => link.lesson_id === lesson.id)
                    .sort(byPosition)
                    .map((link) => link.sign_slug),
            })),
            signs,
        },
    };
}

/** Checks built content. At most 3 errors are named, then how many more there are. */
export function checkContent(built: unknown): CourseResult {
    const errors = validateContent(built);
    if (errors.length > 0) {
        const shown = errors.slice(0, 3).map((error) => `${error.path}: ${error.message}`);
        const more = errors.length > 3 ? ` (and ${errors.length - 3} more)` : "";
        return { ok: false, error: `The course is not valid. ${shown.join("; ")}${more}` };
    }
    return { ok: true, value: contentSchema.parse(built) };
}

function message(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

function makeClient(url: string, key: string, fetch: typeof globalThis.fetch | undefined) {
    return createClient(url, key, {
        global: fetch ? { fetch } : {},
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
}

type Client = ReturnType<typeof makeClient>;
type Read = { ok: true; rows: unknown[] } | { ok: false; error: string };

/**
 * Reads every row of a table, one page at a time, in a fixed order, so that no row is lost
 * when a table has more rows than one response holds.
 */
async function readAll(
    client: Client,
    table: string,
    columns: string,
    order: readonly string[],
    request: { signal: AbortSignal; retry: boolean; pageSize: number },
): Promise<Read> {
    const rows: unknown[] = [];
    for (let from = 0; ; from += request.pageSize) {
        let query = client.from(table).select(columns);
        for (const column of order) query = query.order(column);
        const response = await query
            .range(from, from + request.pageSize - 1)
            .abortSignal(request.signal)
            .retry(request.retry);
        if (response.error) {
            return { ok: false, error: `Could not read ${table}: ${response.error.message}` };
        }
        const page: unknown[] = response.data ?? [];
        rows.push(...page);
        if (page.length < request.pageSize) return { ok: true, rows };
    }
}

/**
 * Reads the course from Supabase and checks it with `validateContent`. It returns the content,
 * or an error text. It never throws.
 */
export async function fetchCourse(options: ClientOptions = {}): Promise<CourseResult> {
    // Written out in full, so that Next.js puts the public values into the browser build.
    const url = options.url ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = options.key ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) {
        return { ok: false, error: "Supabase is not set up (see web/.env.example)." };
    }
    // Only a publishable key. This also refuses secret keys and the old JWT keys, among them
    // the service role key.
    if (!key.startsWith("sb_publishable_")) {
        return {
            ok: false,
            error: "Use the publishable key (sb_publishable_...), never a secret key.",
        };
    }
    const request = {
        signal: AbortSignal.timeout(options.timeoutMs ?? 10_000),
        retry: options.retry ?? true,
        pageSize: options.pageSize ?? PAGE_SIZE,
    };
    try {
        const client = makeClient(url, key, options.fetch);
        const reads = await Promise.all([
            readAll(client, "units", "id,title,position", ["id"], request),
            readAll(client, "lessons", "id,unit_id,title,position", ["id"], request),
            readAll(
                client,
                "lesson_signs",
                "lesson_id,sign_slug,position",
                ["lesson_id", "sign_slug"],
                request,
            ),
            readAll(client, "signs", SIGN_COLUMNS, ["slug"], request),
        ]);
        const tables = [
            ["units", unitRow],
            ["lessons", lessonRow],
            ["lesson_signs", linkRow],
            ["signs", signRow],
        ] as const;
        const parsed: unknown[][] = [];
        for (const [index, [name, row]] of tables.entries()) {
            const read = reads[index];
            if (!read.ok) return read;
            const rows = z.array(row).safeParse(read.rows);
            if (!rows.success) {
                const issue = rows.error.issues[0];
                return {
                    ok: false,
                    error: `The rows of ${name} have an unexpected shape at ${issue.path.join(".")}: ${issue.message}`,
                };
            }
            parsed.push(rows.data);
        }
        // An empty course is valid for `contentSchema`, but useless to a learner. It happens
        // until the seed script (#207) has run.
        if (parsed[0].length === 0) {
            return { ok: false, error: "The course in Supabase is empty." };
        }
        const built = buildContent({
            units: parsed[0] as CourseRows["units"],
            lessons: parsed[1] as CourseRows["lessons"],
            links: parsed[2] as CourseRows["links"],
            signs: parsed[3] as CourseRows["signs"],
        });
        return built.ok ? checkContent(built.value) : built;
    } catch (error) {
        return { ok: false, error: `Could not reach Supabase: ${message(error)}` };
    }
}

/**
 * The course content that ships with the site: `content/course.json` (#193). The site uses it
 * when the course in Supabase cannot be used.
 */
export const BUNDLED_COURSE: Content = contentSchema.parse(course);

/**
 * The course from Supabase, or the bundled course if that fails. `source` says which, and
 * `error` says why the remote course was not used.
 */
export async function loadCourse(
    options: ClientOptions & { bundled?: Content } = {},
): Promise<LoadedCourse> {
    const remote = await fetchCourse(options);
    if (remote.ok) {
        return { content: remote.value, source: "remote", error: null };
    }
    return { content: options.bundled ?? BUNDLED_COURSE, source: "bundled", error: remote.error };
}

/**
 * The address of the avatar clip of a sign (docs/web/supabase.md, section 7). The `?v=` makes
 * a replaced clip fresh in every cache. It is null if Supabase is not set up.
 */
export function clipUrl(
    slug: string,
    version: number,
    url: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
): string | null {
    if (!SLUG_PATTERN.test(slug)) {
        throw new RangeError(`"${slug}" is not a sign slug.`);
    }
    if (!Number.isInteger(version) || version < 1) {
        throw new RangeError(`The clip version must be a whole number from 1, got ${version}.`);
    }
    if (!url) {
        return null;
    }
    return `${url.replace(/\/+$/, "")}/storage/v1/object/public/avatar/clips/${slug}.glb?v=${version}`;
}
