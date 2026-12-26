import { describe, expect, it, vi } from "vitest";

import {
    BUNDLED_COURSE,
    buildContent,
    clipUrl,
    fetchCourse,
    loadCourse,
    SIGN_COLUMNS,
    type CourseRows,
} from "@/lib/content/client";
import { validateContent } from "@/lib/content/rules";

const URL_ = "https://example.supabase.co";
const KEY = "sb_publishable_test";

function sign(slug: string, overrides: Partial<CourseRows["signs"][number]> = {}) {
    return {
        slug,
        word: slug,
        include_class: null,
        practice: true,
        steps: [],
        clip_file: null,
        clip_version: null,
        regional_note: null,
        status: "draft",
        reviewer: null,
        updated_at: "2026-12-19T10:30:00+00:00",
        ...overrides,
    };
}

/** Two units and three lessons, with rows deliberately out of order. */
function rows(): CourseRows {
    return {
        units: [
            { id: "people", title: "People", position: 1 },
            { id: "greetings", title: "Greetings", position: 0 },
        ],
        lessons: [
            { id: "people-1", unit_id: "people", title: "Family", position: 0 },
            { id: "greetings-2", unit_id: "greetings", title: "Times of day", position: 1 },
            { id: "greetings-1", unit_id: "greetings", title: "Hello", position: 0 },
        ],
        links: [
            { lesson_id: "greetings-1", sign_slug: "thank-you", position: 1 },
            { lesson_id: "greetings-1", sign_slug: "hello", position: 0 },
            { lesson_id: "greetings-2", sign_slug: "good-night", position: 0 },
            { lesson_id: "people-1", sign_slug: "mother", position: 0 },
        ],
        signs: [
            sign("good-night"),
            sign("hello", {
                include_class: "48. Hello",
                clip_file: "hello.glb",
                clip_version: 3,
                status: "approved",
                reviewer: "A fluent signer",
                steps: ["Raise your hand."],
            }),
            sign("mother", { updated_at: "2026-12-20T23:30:00-02:00" }),
            sign("thank-you"),
        ],
    };
}

/** A fake fetch that answers each table with its rows, and records the requests. */
function fakeFetch(
    data: CourseRows = rows(),
    answer: (table: string) => Response | undefined = () => undefined,
) {
    const tables: Record<string, unknown[]> = {
        units: data.units,
        lessons: data.lessons,
        lesson_signs: data.links,
        signs: data.signs,
    };
    const requests: { url: URL; headers: Headers }[] = [];
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(input instanceof Request ? input.url : String(input));
        requests.push({ url, headers: new Headers(init?.headers) });
        const table = url.pathname.replace("/rest/v1/", "");
        const custom = answer(table);
        if (custom) return custom;
        return new Response(JSON.stringify(tables[table]), {
            status: 200,
            headers: { "content-type": "application/json" },
        });
    });
    return { fetch: fetch as unknown as typeof globalThis.fetch, requests };
}

describe("buildContent", () => {
    it("orders units, lessons and the signs of a lesson by position", () => {
        const built = buildContent(rows());

        expect(built.ok).toBe(true);
        if (!built.ok) return;
        expect(validateContent(built.value)).toEqual([]);
        expect(built.value).toMatchObject({
            units: [
                { id: "greetings", lessons: ["greetings-1", "greetings-2"] },
                { id: "people", lessons: ["people-1"] },
            ],
            lessons: [
                { id: "greetings-1", signs: ["hello", "thank-you"] },
                { id: "greetings-2", signs: ["good-night"] },
                { id: "people-1", signs: ["mother"] },
            ],
        });
    });

    it("maps the sign columns, with a clip or a null clip and the UTC day", () => {
        const built = buildContent(rows());
        if (!built.ok) throw new Error(built.error);
        const signs = (built.value as { signs: Record<string, unknown>[] }).signs;

        expect(signs[1]).toEqual({
            slug: "hello",
            word: "hello",
            includeClass: "48. Hello",
            practice: true,
            steps: ["Raise your hand."],
            clip: { file: "hello.glb", version: 3 },
            regionalNote: null,
            status: "approved",
            reviewer: "A fluent signer",
            updated: "2026-12-19",
        });
        expect(signs[0].clip).toBeNull();
        // 23:30 at UTC-2 is already the next day in UTC.
        expect(signs[2].updated).toBe("2026-12-21");
    });

    it("refuses a link to a missing lesson", () => {
        const data = rows();
        data.lessons = data.lessons.filter((lesson) => lesson.id !== "people-1");

        expect(buildContent(data)).toEqual({
            ok: false,
            error: 'Sign "mother" is in lesson "people-1", which is missing.',
        });
    });

    it("refuses a lesson of a missing unit", () => {
        const data = rows();
        data.units = data.units.filter((unit) => unit.id !== "people");

        expect(buildContent(data)).toEqual({
            ok: false,
            error: 'Lesson "people-1" is in unit "people", which is missing.',
        });
    });

    it("refuses a time that is not a time", () => {
        const data = rows();
        data.signs[0] = sign("good-night", { updated_at: "yesterday" });

        expect(buildContent(data)).toEqual({
            ok: false,
            error: 'Sign "good-night" has no valid updated_at: "yesterday".',
        });
    });
});

describe("fetchCourse", () => {
    it("reads the four tables with the publishable key and named sign columns", async () => {
        const { fetch, requests } = fakeFetch();

        const result = await fetchCourse({ url: URL_, key: KEY, fetch });

        expect(result.ok).toBe(true);
        if (result.ok) expect(result.value.lessons.map((lesson) => lesson.id)).toHaveLength(3);
        const signs = requests.find((request) => request.url.pathname === "/rest/v1/signs");
        expect(signs?.url.searchParams.get("select")).toBe(SIGN_COLUMNS);
        expect(SIGN_COLUMNS).not.toContain("*");
        expect(SIGN_COLUMNS).not.toContain("reviewer_id");
        expect(requests).toHaveLength(4);
        for (const request of requests) expect(request.headers.get("apikey")).toBe(KEY);
    });

    it("gives an error text when a request fails", async () => {
        const { fetch } = fakeFetch(rows(), (table) =>
            table === "signs"
                ? new Response(JSON.stringify({ message: "permission denied for table signs" }), {
                      status: 401,
                      headers: { "content-type": "application/json" },
                  })
                : undefined,
        );

        expect(await fetchCourse({ url: URL_, key: KEY, fetch })).toEqual({
            ok: false,
            error: "Could not read signs: permission denied for table signs",
        });
    });

    it("never throws when the network is down", async () => {
        const fetch = vi.fn(async () => {
            throw new TypeError("fetch failed");
        }) as unknown as typeof globalThis.fetch;

        const result = await fetchCourse({ url: URL_, key: KEY, fetch, retry: false });

        expect(result.ok).toBe(false);
        if (!result.ok) expect(result.error).toContain("fetch failed");
    });

    it("refuses rows of an unexpected shape", async () => {
        const data = rows();
        (data.units[0] as unknown as Record<string, unknown>).position = "first";
        const { fetch } = fakeFetch(data);

        const result = await fetchCourse({ url: URL_, key: KEY, fetch });

        expect(result).toMatchObject({ ok: false });
        if (!result.ok)
            expect(result.error).toContain(
                "The rows of units have an unexpected shape at 0.position",
            );
    });

    it("refuses content that validateContent rejects", async () => {
        const data = rows();
        data.signs[3] = sign("thank-you", { status: "approved" }); // no clip and no reviewer
        const { fetch } = fakeFetch(data);

        const result = await fetchCourse({ url: URL_, key: KEY, fetch });

        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.error).toContain("The course is not valid.");
            expect(result.error).toContain("signs[3].clip");
        }
    });

    it("names at most 3 errors", async () => {
        const data = rows();
        data.signs = data.signs.map((row) => ({
            ...row,
            status: "approved",
            clip_file: null,
            clip_version: null,
        }));
        const { fetch } = fakeFetch(data);

        const result = await fetchCourse({ url: URL_, key: KEY, fetch });

        if (result.ok) throw new Error("expected an error");
        expect(result.error).toMatch(/\(and \d+ more\)$/);
        expect(result.error.split("; ")).toHaveLength(3);
    });

    it("needs a URL and a key, and refuses a secret key", async () => {
        const { fetch } = fakeFetch();

        expect(await fetchCourse({ url: "", key: KEY, fetch })).toMatchObject({ ok: false });
        expect(await fetchCourse({ url: URL_, key: "", fetch })).toMatchObject({ ok: false });
        expect(fetch).not.toHaveBeenCalled();
    });

    it.each([
        ["a secret key", "sb_secret_abc"],
        // The old JWT keys: the payload of this one says "role": "service_role".
        ["an old service role key", "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.sig"],
        ["an old anon key", "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.sig"],
    ])("refuses %s, and accepts only a publishable key", async (_name, key) => {
        const { fetch } = fakeFetch();

        expect(await fetchCourse({ url: URL_, key, fetch })).toEqual({
            ok: false,
            error: "Use the publishable key (sb_publishable_...), never a secret key.",
        });
        expect(fetch).not.toHaveBeenCalled();
    });
});

describe("fetchCourse in pages", () => {
    /** A fake fetch that answers with the rows that `offset` and `limit` ask for. */
    function pagedFetch(data: CourseRows) {
        const tables: Record<string, unknown[]> = {
            units: data.units,
            lessons: data.lessons,
            lesson_signs: data.links,
            signs: data.signs,
        };
        const requests: URL[] = [];
        const fetch = vi.fn(async (input: RequestInfo | URL) => {
            const url = new URL(input instanceof Request ? input.url : String(input));
            requests.push(url);
            const offset = Number(url.searchParams.get("offset"));
            const limit = Number(url.searchParams.get("limit"));
            const all = tables[url.pathname.replace("/rest/v1/", "")];
            return new Response(JSON.stringify(all.slice(offset, offset + limit)), {
                status: 200,
                headers: { "content-type": "application/json" },
            });
        });
        return { fetch: fetch as unknown as typeof globalThis.fetch, requests };
    }

    it("reads every page, so that no row is lost", async () => {
        const { fetch, requests } = pagedFetch(rows());

        const result = await fetchCourse({ url: URL_, key: KEY, fetch, pageSize: 2 });

        if (!result.ok) throw new Error(result.error);
        expect(result.value.lessons.find((lesson) => lesson.id === "greetings-1")?.signs).toEqual([
            "hello",
            "thank-you",
        ]);
        expect(result.value.signs).toHaveLength(4);
        // 4 links and 4 signs in pages of 2: 3 requests each (2, 2, then an empty page).
        const links = requests.filter((url) => url.pathname === "/rest/v1/lesson_signs");
        expect(links.map((url) => url.searchParams.get("offset"))).toEqual(["0", "2", "4"]);
        expect(links[0].searchParams.get("order")).toBe("lesson_id.asc,sign_slug.asc");
    });

    it("stops after a short page", async () => {
        const { fetch, requests } = pagedFetch(rows());

        await fetchCourse({ url: URL_, key: KEY, fetch, pageSize: 3 });

        const units = requests.filter((url) => url.pathname === "/rest/v1/units");
        expect(units).toHaveLength(1);
        expect(units[0].searchParams.get("limit")).toBe("3");
    });
});

describe("fetchCourse with a deadline", () => {
    it("gives up on a request that never answers", async () => {
        const fetch = vi.fn(
            (_input: RequestInfo | URL, init?: RequestInit) =>
                new Promise<Response>((_resolve, reject) => {
                    init?.signal?.addEventListener("abort", () =>
                        reject(new DOMException("The operation timed out.", "TimeoutError")),
                    );
                }),
        ) as unknown as typeof globalThis.fetch;

        const loaded = await loadCourse({
            url: URL_,
            key: KEY,
            fetch,
            retry: false,
            timeoutMs: 50,
        });

        expect(loaded.source).toBe("bundled");
        expect(loaded.error).toMatch(/timed out|abort/i);
    });
});

describe("loadCourse", () => {
    it("uses the remote course when it can", async () => {
        const { fetch } = fakeFetch();

        const loaded = await loadCourse({ url: URL_, key: KEY, fetch });

        expect(loaded.source).toBe("remote");
        expect(loaded.error).toBeNull();
        expect(loaded.content.units[0].id).toBe("greetings");
    });

    it("falls back to the bundled course and says why", async () => {
        const fetch = vi.fn(async () => {
            throw new TypeError("fetch failed");
        }) as unknown as typeof globalThis.fetch;

        const loaded = await loadCourse({ url: URL_, key: KEY, fetch, retry: false });

        expect(loaded.source).toBe("bundled");
        expect(loaded.content).toBe(BUNDLED_COURSE);
        expect(loaded.error).toContain("fetch failed");
    });

    it("falls back when the four tables are empty", async () => {
        const { fetch } = fakeFetch({ units: [], lessons: [], links: [], signs: [] });

        const loaded = await loadCourse({ url: URL_, key: KEY, fetch });

        expect(loaded).toEqual({
            content: BUNDLED_COURSE,
            source: "bundled",
            error: "The course in Supabase is empty.",
        });
    });

    it("falls back when Supabase is not set up", async () => {
        const loaded = await loadCourse({ url: "", key: "" });

        expect(loaded).toMatchObject({
            source: "bundled",
            error: expect.stringContaining("not set up"),
        });
    });

    it("can be given another bundled course", async () => {
        const bundled = { units: [], lessons: [], signs: [] };

        expect((await loadCourse({ url: "", key: "", bundled })).content).toBe(bundled);
    });

    it("ships a bundled course that is valid", () => {
        expect(validateContent(BUNDLED_COURSE)).toEqual([]);
    });
});

describe("clipUrl", () => {
    it("gives the public address with the version", () => {
        expect(clipUrl("thank-you", 2, URL_)).toBe(
            `${URL_}/storage/v1/object/public/avatar/clips/thank-you.glb?v=2`,
        );
        expect(clipUrl("hello", 1, `${URL_}/`)).toBe(
            `${URL_}/storage/v1/object/public/avatar/clips/hello.glb?v=1`,
        );
    });

    it("is null when Supabase is not set up", () => {
        expect(clipUrl("hello", 1, "")).toBeNull();
    });

    it.each([
        ["Hello", 1],
        ["../hello", 1],
        ["hello", 0],
        ["hello", 1.5],
    ])("refuses the slug %j with the version %j", (slug, version) => {
        expect(() => clipUrl(slug, version, URL_)).toThrow(RangeError);
    });
});
