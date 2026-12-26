import { validateContent, type ContentError } from "@/lib/content/rules";
import { contentSchema } from "@/lib/content/schema";

export type SeedResult = { ok: true; sql: string } | { ok: false; errors: ContentError[] };

/** A SQL text. Postgres reads everything between the quotes as text, except a quote. */
function text(value: string): string {
    return `'${value.replaceAll("'", "''")}'`;
}

function textOrNull(value: string | null): string {
    return value === null ? "null" : text(value);
}

function textArray(values: readonly string[]): string {
    return `array[${values.map(text).join(", ")}]::text[]`;
}

/** The ids of the units or lessons of the file, for a `not in` list. */
function ids(items: readonly { id: string }[]): string {
    return items.map((item) => text(item.id)).join(", ");
}

/** The rows of a `values` list or of a `not in` list, one on each line. */
function rows(items: readonly string[][]): string {
    return items.map((item) => `    (${item.join(", ")})`).join(",\n");
}

/**
 * The database keeps the unit in the lesson, so each lesson needs exactly one unit.
 * `validateContent` does not check this.
 */
function unitOfEachLesson(
    units: readonly { id: string; lessons: readonly string[] }[],
    lessons: readonly { id: string }[],
): { places: Map<string, { unit: string; position: number }>; errors: ContentError[] } {
    const places = new Map<string, { unit: string; position: number }>();
    const errors: ContentError[] = [];
    units.forEach((unit, i) => {
        unit.lessons.forEach((id, position) => {
            const first = places.get(id);
            if (first) {
                errors.push({
                    path: `units[${i}].lessons[${position}]`,
                    message: `Lesson "${id}" is already in unit "${first.unit}".`,
                });
            } else {
                places.set(id, { unit: unit.id, position });
            }
        });
    });
    lessons.forEach((lesson, i) => {
        if (!places.has(lesson.id)) {
            errors.push({
                path: `lessons[${i}].id`,
                message: `Lesson "${lesson.id}" is not in a unit.`,
            });
        }
    });
    return { places, errors };
}

/**
 * Checks the course and writes the SQL that puts it in the database (docs/web/supabase.md,
 * section 14). It is safe to run the SQL again:
 *
 * - A row that exists is updated. A row that did not change is not touched.
 * - It never writes `status`, `reviewer`, `reviewer_id` or the clip columns.
 * - Empty steps and an empty regional note in the file do not erase the ones in the database,
 *   because a signer writes them there.
 * - It does not delete units, lessons or signs. It only removes a sign from a lesson of the file
 *   when the file does not have it in that lesson.
 * - A unit or lesson that is not in the file goes after the ones of the file, if it has a
 *   position that the file needs.
 * - It stops, and changes nothing, if a unit would have no lessons or a lesson no signs. The site
 *   cannot read such a course.
 */
export function seedSql(input: unknown): SeedResult {
    const invalid = validateContent(input);
    if (invalid.length > 0) return { ok: false, errors: invalid };

    const { units, lessons, signs } = contentSchema.parse(input);
    if (lessons.length === 0) {
        return { ok: false, errors: [{ path: "(root)", message: "The course is empty." }] };
    }
    const { places, errors } = unitOfEachLesson(units, lessons);
    if (errors.length > 0) return { ok: false, errors };

    const unitRows = units.map((unit, position) => [
        text(unit.id),
        text(unit.title),
        String(position),
    ]);
    const lessonRows = lessons.map((lesson) => {
        const place = places.get(lesson.id)!;
        return [text(lesson.id), text(place.unit), text(lesson.title), String(place.position)];
    });
    const signRows = signs.map((sign) => [
        text(sign.slug),
        text(sign.word),
        textOrNull(sign.includeClass),
        String(sign.practice),
        textArray(sign.steps),
        textOrNull(sign.regionalNote),
    ]);
    const links = lessons.flatMap((lesson) =>
        lesson.signs.map((slug, position) => [text(lesson.id), text(slug), String(position)]),
    );

    const parts = [
        `-- Made by web/scripts/seed-sql.mjs. Do not edit it. Change the course file and run the script again.
begin;`,
        `-- A unit that is not in the file goes to the end, if the file needs its position.
update public.units
set position = moved.position
from (
    select id, greatest(last, ${units.length - 1}) + row_number() over (order by position) as position
    from (
        select id, position, max(position) over () as last
        from public.units
        where id not in (${ids(units)})
    ) as kept
    where position < ${units.length}
) as moved
where units.id = moved.id;`,
        `insert into public.units (id, title, position)
values
${rows(unitRows)}
on conflict (id) do update
    set title = excluded.title, position = excluded.position
    where (units.title, units.position) is distinct from (excluded.title, excluded.position);`,
        `-- The same for a lesson that is not in the file, in a unit of the file.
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
${rows(units.map((unit) => [text(unit.id), String(unit.lessons.length)]))}
        ) as file (unit_id, lesson_count) on file.unit_id = lessons.unit_id
        where lessons.id not in (${ids(lessons)})
    ) as kept
    where position < lesson_count
) as moved
where lessons.id = moved.id;`,
        `insert into public.lessons (id, unit_id, title, position)
values
${rows(lessonRows)}
on conflict (id) do update
    set unit_id = excluded.unit_id, title = excluded.title, position = excluded.position
    where (lessons.unit_id, lessons.title, lessons.position)
        is distinct from (excluded.unit_id, excluded.title, excluded.position);`,
        `-- A new sign is a draft with no clip. Empty steps and an empty note keep what the database has.
insert into public.signs (slug, word, include_class, practice, steps, regional_note)
values
${rows(signRows)}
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
        );`,
        `delete from public.lesson_signs
where lesson_id in (${ids(lessons)})
    and (lesson_id, sign_slug) not in (
${rows(links.map(([lesson, slug]) => [lesson, slug]))}
    );`,
        `insert into public.lesson_signs (lesson_id, sign_slug, position)
values
${rows(links)}
on conflict (lesson_id, sign_slug) do update
    set position = excluded.position
    where lesson_signs.position is distinct from excluded.position;`,
        `-- The site cannot read a unit with no lessons or a lesson with no signs.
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
$check$;`,
        "commit;",
        `-- What the database holds now.
select
    (select count(*) from public.units) as units,
    (select count(*) from public.lessons) as lessons,
    (select count(*) from public.lesson_signs) as lesson_signs,
    (select count(*) from public.signs) as signs,
    (select count(*) from public.signs where status = 'draft') as drafts;`,
    ];
    return { ok: true, sql: `${parts.join("\n\n")}\n` };
}
