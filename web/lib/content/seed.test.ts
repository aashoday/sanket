import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import course from "@/content/course.json";
import { seedSql } from "@/lib/content/seed";

function sign(slug: string, word: string) {
    return {
        slug,
        word,
        includeClass: null as string | null,
        practice: false,
        steps: [] as string[],
        clip: null as { file: string; version: number } | null,
        regionalNote: null as string | null,
        status: "draft",
        reviewer: null as string | null,
        updated: "2026-12-26",
    };
}

function small() {
    return {
        units: [{ id: "greetings", title: "Greetings", lessons: ["greetings-1"] }],
        lessons: [{ id: "greetings-1", title: "Greetings 1", signs: ["hello", "bye"] }],
        signs: [sign("hello", "Hello"), sign("bye", "Bye")],
    };
}

function sqlOf(input: unknown): string {
    const result = seedSql(input);
    if (!result.ok) throw new Error(JSON.stringify(result.errors));
    return result.sql;
}

describe("seedSql", () => {
    it("writes the SQL of a small course", () => {
        expect(sqlOf(small())).toMatchInlineSnapshot(`
          "-- Made by web/scripts/seed-sql.mjs. Do not edit it. Change the course file and run the script again.
          begin;

          -- A unit that is not in the file goes to the end, if the file needs its position.
          update public.units
          set position = moved.position
          from (
              select id, greatest(last, 0) + row_number() over (order by position) as position
              from (
                  select id, position, max(position) over () as last
                  from public.units
                  where id not in ('greetings')
              ) as kept
              where position < 1
          ) as moved
          where units.id = moved.id;

          insert into public.units (id, title, position)
          values
              ('greetings', 'Greetings', 0)
          on conflict (id) do update
              set title = excluded.title, position = excluded.position
              where (units.title, units.position) is distinct from (excluded.title, excluded.position);

          -- The same for a lesson that is not in the file, in a unit of the file.
          update public.lessons
          set position = moved.position
          from (
              select
                  id,
                  greatest(last, lesson_count - 1)
                      + row_number() over (partition by unit_id order by position) as position
              from (
                  select
                      lessons.id,
                      lessons.unit_id,
                      lessons.position,
                      file.lesson_count,
                      max(lessons.position) over (partition by lessons.unit_id) as last
                  from public.lessons
                  join (
                      values
              ('greetings', 1)
                  ) as file (unit_id, lesson_count) on file.unit_id = lessons.unit_id
                  where lessons.id not in ('greetings-1')
              ) as kept
              where position < lesson_count
          ) as moved
          where lessons.id = moved.id;

          insert into public.lessons (id, unit_id, title, position)
          values
              ('greetings-1', 'greetings', 'Greetings 1', 0)
          on conflict (id) do update
              set unit_id = excluded.unit_id, title = excluded.title, position = excluded.position
              where (lessons.unit_id, lessons.title, lessons.position)
                  is distinct from (excluded.unit_id, excluded.title, excluded.position);

          -- A new sign is a draft with no clip. Empty steps and an empty note keep what the database has.
          insert into public.signs (slug, word, include_class, practice, steps, regional_note)
          values
              ('hello', 'Hello', null, false, array[]::text[], null),
              ('bye', 'Bye', null, false, array[]::text[], null)
          on conflict (slug) do update
              set word = excluded.word,
                  include_class = excluded.include_class,
                  practice = excluded.practice,
                  steps = case when cardinality(excluded.steps) = 0 then signs.steps else excluded.steps end,
                  regional_note = coalesce(excluded.regional_note, signs.regional_note)
              where (signs.word, signs.include_class, signs.practice)
                      is distinct from (excluded.word, excluded.include_class, excluded.practice)
                  or (cardinality(excluded.steps) > 0 and signs.steps is distinct from excluded.steps)
                  or (
                      excluded.regional_note is not null
                      and signs.regional_note is distinct from excluded.regional_note
                  );

          delete from public.lesson_signs
          where lesson_id in ('greetings-1')
              and (lesson_id, sign_slug) not in (
              ('greetings-1', 'hello'),
              ('greetings-1', 'bye')
              );

          insert into public.lesson_signs (lesson_id, sign_slug, position)
          values
              ('greetings-1', 'hello', 0),
              ('greetings-1', 'bye', 1)
          on conflict (lesson_id, sign_slug) do update
              set position = excluded.position
              where lesson_signs.position is distinct from excluded.position;

          -- The site cannot read a unit with no lessons or a lesson with no signs.
          do $check$
          declare
              v_empty text;
          begin
              select string_agg(units.id, ', ' order by units.position) into v_empty
              from public.units
              where not exists (select 1 from public.lessons where lessons.unit_id = units.id);
              if v_empty is not null then
                  raise exception 'Nothing was changed. These units would have no lessons: %. See section 14 of docs/web/supabase.md.', v_empty;
              end if;

              select string_agg(lessons.id, ', ' order by lessons.id) into v_empty
              from public.lessons
              where not exists (select 1 from public.lesson_signs where lesson_signs.lesson_id = lessons.id);
              if v_empty is not null then
                  raise exception 'Nothing was changed. These lessons would have no signs: %. See section 14 of docs/web/supabase.md.', v_empty;
              end if;
          end;
          $check$;

          commit;

          -- What the database holds now.
          select
              (select count(*) from public.units) as units,
              (select count(*) from public.lessons) as lessons,
              (select count(*) from public.lesson_signs) as lesson_signs,
              (select count(*) from public.signs) as signs,
              (select count(*) from public.signs where status = 'draft') as drafts;
          "
        `);
    });

    it("runs in one transaction", () => {
        const sql = sqlOf(small());
        expect(sql.match(/^begin;$/gm)).toHaveLength(1);
        expect(sql.match(/^commit;$/gm)).toHaveLength(1);
    });

    it("never writes the review columns or the clip columns", () => {
        const input = small();
        input.signs[0] = {
            ...input.signs[0],
            steps: ["Wave."],
            clip: { file: "hello.glb", version: 3 },
            status: "approved",
            reviewer: "A signer of the file",
        };
        const writes = sqlOf(input).split("commit;")[0];
        expect(writes).not.toMatch(/\b(status|reviewer|reviewer_id|clip_file|clip_version)\b/);
        expect(writes).not.toContain("A signer of the file");
        expect(writes).not.toContain("hello.glb");
    });

    it("keeps quotes, line breaks and SQL in a text as text", () => {
        const input = small();
        input.signs[0].word = "It's'); drop table signs; --";
        input.signs[0].steps = ["Don't move.", "Line 1\nLine 2"];
        input.signs[0].regionalNote = "In Mumbai it's different.";
        const sql = sqlOf(input);
        expect(sql).toContain("'It''s''); drop table signs; --'");
        expect(sql).toContain("array['Don''t move.', 'Line 1\nLine 2']::text[]");
        expect(sql).toContain("'In Mumbai it''s different.'");
    });

    it("has every unit, lesson and sign of the course", () => {
        const sql = sqlOf(course);
        const ids = [
            ...course.units.map((unit) => unit.id),
            ...course.lessons.map((lesson) => lesson.id),
            ...course.signs.map((item) => item.slug),
        ];
        for (const id of ids) expect(sql).toContain(`    ('${id}', `);
    });

    it("refuses content that breaks a rule", () => {
        const input = small();
        input.lessons[0].signs.push("missing");
        expect(seedSql(input)).toEqual({
            ok: false,
            errors: [{ path: "lessons[0].signs[2]", message: 'Sign "missing" does not exist.' }],
        });
    });

    it("refuses the character U+0000, which Postgres cannot store", () => {
        const input = small();
        input.signs[0].steps = ["Wave.", "Smile\0."];
        expect(seedSql(input)).toEqual({
            ok: false,
            errors: [
                {
                    path: "signs[0].steps[1]",
                    message: "Remove the character U+0000 from the text.",
                },
            ],
        });
    });

    it("moves a row that is not in the file before it writes the positions", () => {
        const sql = sqlOf(small());
        for (const table of ["units", "lessons"]) {
            const move = sql.indexOf(`update public.${table}\nset position`);
            expect(move).toBeGreaterThan(-1);
            expect(move).toBeLessThan(sql.indexOf(`insert into public.${table}`));
        }
    });

    it("checks for empty units and lessons after all changes, before the commit", () => {
        const sql = sqlOf(small());
        const check = sql.indexOf("do $check$");
        expect(check).toBeGreaterThan(sql.indexOf("insert into public.lesson_signs"));
        expect(check).toBeLessThan(sql.indexOf("commit;"));
    });

    it("refuses a lesson that is in two units or in none", () => {
        const input = small();
        input.units.push({ id: "family", title: "Family", lessons: ["greetings-1"] });
        input.lessons.push({ id: "family-1", title: "Family 1", signs: ["bye"] });
        expect(seedSql(input)).toEqual({
            ok: false,
            errors: [
                {
                    path: "units[1].lessons[0]",
                    message: 'Lesson "greetings-1" is already in unit "greetings".',
                },
                { path: "lessons[1].id", message: 'Lesson "family-1" is not in a unit.' },
            ],
        });
    });

    it("refuses an empty course", () => {
        expect(seedSql({ units: [], lessons: [], signs: [] })).toMatchObject({ ok: false });
    });
});

describe("scripts/seed-sql.mjs", () => {
    const folder = mkdtempSync(join(tmpdir(), "seed-sql-"));
    afterAll(() => rmSync(folder, { recursive: true }));

    const run = (...args: string[]) =>
        spawnSync(process.execPath, [resolve(process.cwd(), "scripts/seed-sql.mjs"), ...args], {
            encoding: "utf8",
        });

    it("prints the SQL of content/course.json", () => {
        const result = run();
        expect(result.stderr).toBe("");
        expect(result.status).toBe(0);
        expect(result.stdout).toBe(sqlOf(course));
    });

    it("stops with exit code 1 and prints no SQL when the content is not valid", () => {
        const input = small();
        input.signs[1].slug = "hello";
        const file = join(folder, "invalid.json");
        writeFileSync(file, JSON.stringify(input));
        const result = run(file);
        expect(result.status).toBe(1);
        expect(result.stdout).toBe("");
        expect(result.stderr).toContain('signs[1].slug: "hello" is already used by signs[0].');
    });

    it("stops with exit code 1 when the file is missing or is not JSON", () => {
        const file = join(folder, "broken.json");
        writeFileSync(file, "{");
        for (const path of [file, join(folder, "missing.json")]) {
            const result = run(path);
            expect(result.status).toBe(1);
            expect(result.stdout).toBe("");
            expect(result.stderr).toContain("Could not read");
        }
    });
});
