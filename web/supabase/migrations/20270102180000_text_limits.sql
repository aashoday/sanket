-- Limits for the texts of the course (issue #261). If a maintainer account is stolen, it cannot
-- store very long texts, or characters that hide or turn around what a text says.
--
-- The numbers are also in web/lib/content/schema.ts (TEXT_LIMITS). A test compares them. Each rule
-- has its own name, because the maintainer area turns the name into plain words
-- (web/lib/maintainer/review.ts).
--
-- If a row breaks a rule already, this migration stops and changes nothing.

-- True when the text has no control character, no line break and no character that changes the text
-- direction. Joiners (U+200C, U+200D) are allowed, because Indian scripts need them.
create function private.is_plain_text(value text)
returns boolean
language sql
immutable
set search_path = ''
as $$
    select value !~ '[\u0001-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]'
$$;

-- The same for each item of a list, and no item is longer than the limit. (A CHECK cannot have a
-- subquery, so the checks call these functions.)
create function private.texts_plain(items text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
    select not exists (
        select 1 from unnest(items) as item where not private.is_plain_text(item)
    )
$$;

create function private.texts_at_most(items text[], max_length integer)
returns boolean
language sql
immutable
set search_path = ''
as $$
    select not exists (select 1 from unnest(items) as item where char_length(item) > max_length)
$$;

revoke all on function
    private.is_plain_text(text),
    private.texts_plain(text[]),
    private.texts_at_most(text[], integer)
from public;
grant execute on function
    private.is_plain_text(text),
    private.texts_plain(text[]),
    private.texts_at_most(text[], integer)
to authenticated;

alter domain public.slug add constraint slug_length check (char_length(value) <= 60);

alter table public.units
    add constraint units_title_length check (char_length(title) <= 80),
    add constraint units_title_characters check (private.is_plain_text(title));

alter table public.lessons
    add constraint lessons_title_length check (char_length(title) <= 80),
    add constraint lessons_title_characters check (private.is_plain_text(title));

alter table public.signs
    add constraint signs_word_length check (char_length(word) <= 60),
    add constraint signs_word_characters check (private.is_plain_text(word)),
    add constraint signs_include_class_length check (char_length(include_class) <= 60),
    add constraint signs_include_class_characters check (private.is_plain_text(include_class)),
    add constraint signs_regional_note_length check (char_length(regional_note) <= 500),
    add constraint signs_regional_note_characters check (private.is_plain_text(regional_note)),
    add constraint signs_steps_count check (cardinality(steps) <= 12),
    add constraint signs_steps_length check (private.texts_at_most(steps, 300)),
    add constraint signs_steps_characters check (private.texts_plain(steps));

-- The name of a signer goes from here to `signs.reviewer`, which the site shows.
alter table public.team
    add constraint team_public_name_length check (char_length(public_name) <= 60),
    add constraint team_public_name_characters check (private.is_plain_text(public_name));

-- The note of "Back to draft". It can have line breaks and tabs.
alter table public.sign_review_log
    add constraint sign_review_log_note_length check (char_length(note) <= 500),
    add constraint sign_review_log_note_characters
        check (private.is_plain_text(translate(note, E'\t\n\r', '')));
