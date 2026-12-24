-- Content tables for the Sanket course (issue #166).
--
-- Every table has row level security on, and nobody has any grant yet. So nobody can use a table
-- through the API until the grants and policies of the next migrations. This is "deny by default".

-- Helper functions live in a schema that the API does not expose.
create schema if not exists private;

-- A slug: lowercase letters, digits and single hyphens. It is the same rule as in
-- web/lib/content/schema.ts. Slugs are also the names of avatar clip files, so they never change.
create domain public.slug as text
    constraint slug_format check (value ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

-- True when the text is empty or has only white space. This matches `trim()` in the content
-- schema (web/lib/content/schema.ts): tabs, line breaks and the Unicode space characters count.
-- `btrim()` alone removes only the space character.
create function private.is_blank(value text)
returns boolean
language sql
immutable
set search_path = ''
as $$
    select value !~ '[^[:space:]\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]'
$$;

-- True when no item of the list is empty or only white space. (A CHECK cannot have a subquery,
-- so the check calls this function.)
create function private.texts_not_blank(items text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
    select not exists (
        select 1 from unnest(items) as item where item is null or private.is_blank(item)
    )
$$;

revoke all on function private.is_blank(text), private.texts_not_blank(text[]) from public;
grant usage on schema private to authenticated;
grant execute on function private.is_blank(text), private.texts_not_blank(text[]) to authenticated;

-- Units of the course.
create table public.units (
    id public.slug primary key,
    title text not null
        constraint units_title_not_blank check (not private.is_blank(title)),
    position integer not null
        constraint units_position_not_negative check (position >= 0),
    -- The check of a unique position waits until the end of the transaction, so that
    -- two units can swap their positions in one transaction.
    constraint units_position_key unique (position) deferrable initially deferred
);

-- A lesson belongs to one unit.
create table public.lessons (
    id public.slug primary key,
    unit_id public.slug not null
        references public.units (id) on update restrict on delete restrict,
    title text not null
        constraint lessons_title_not_blank check (not private.is_blank(title)),
    position integer not null
        constraint lessons_position_not_negative check (position >= 0),
    constraint lessons_unit_position_key unique (unit_id, position) deferrable initially deferred
);

create index lessons_unit_id_idx on public.lessons (unit_id);

-- A sign. The columns follow web/lib/content/schema.ts. `reviewer` is the name that the site may
-- show. `reviewer_id` is the signer's account. It is private and no one can read it through the API.
create table public.signs (
    slug public.slug primary key,
    word text not null,
    include_class text,
    practice boolean not null default true,
    steps text[] not null default '{}',
    clip_file text,
    clip_version integer,
    regional_note text,
    status text not null default 'draft',
    reviewer text,
    reviewer_id uuid
        references auth.users (id) on update restrict on delete restrict,
    updated_at timestamptz not null default now(),

    constraint signs_word_not_blank check (not private.is_blank(word)),
    constraint signs_include_class_not_blank
        check (include_class is null or not private.is_blank(include_class)),
    constraint signs_regional_note_not_blank
        check (regional_note is null or not private.is_blank(regional_note)),
    constraint signs_steps_not_blank check (private.texts_not_blank(steps)),
    -- The steps are a flat list. (An empty list has no dimension.)
    constraint signs_steps_one_dimension check (array_ndims(steps) is null or array_ndims(steps) = 1),
    -- The clip has a file and a version, or neither.
    constraint signs_clip_both_or_none check ((clip_file is null) = (clip_version is null)),
    constraint signs_clip_version_positive check (clip_version is null or clip_version > 0),
    -- The clip is named after the sign (see docs/web/avatar-spec.md).
    constraint signs_clip_file_is_slug check (clip_file is null or clip_file = slug || '.glb'),
    constraint signs_status_valid check (status in ('draft', 'in_review', 'approved')),
    -- A sign that is not a draft needs a clip.
    constraint signs_review_needs_clip check (status = 'draft' or clip_file is not null),
    -- An approved sign needs a reviewer and at least one step.
    constraint signs_approved_needs_review_data check (
        status <> 'approved'
        or (
            reviewer is not null and not private.is_blank(reviewer)
            and reviewer_id is not null
            and cardinality(steps) >= 1
        )
    ),
    -- Only an approved sign has a reviewer.
    constraint signs_reviewer_only_when_approved check (
        status = 'approved' or (reviewer is null and reviewer_id is null)
    )
);

-- The signs of a lesson, in order. A sign can be in more than one lesson, but only once in one.
create table public.lesson_signs (
    lesson_id public.slug not null
        references public.lessons (id) on update restrict on delete cascade,
    sign_slug public.slug not null
        references public.signs (slug) on update restrict on delete restrict,
    position integer not null
        constraint lesson_signs_position_not_negative check (position >= 0),
    primary key (lesson_id, sign_slug),
    constraint lesson_signs_position_key unique (lesson_id, position) deferrable initially deferred
);

create index lesson_signs_sign_slug_idx on public.lesson_signs (sign_slug);

-- The people who can work on content. Only someone with the SQL editor can change this table.
create table public.team (
    user_id uuid primary key
        references auth.users (id) on update restrict on delete cascade,
    is_maintainer boolean not null default false,
    is_signer boolean not null default false,
    -- The name that the site may show for an approval. A real name only with the signer's consent.
    public_name text not null default 'A fluent signer'
        constraint team_public_name_not_blank check (not private.is_blank(public_name)),
    created_at timestamptz not null default now()
);

-- The history of review decisions. Rows are only added, never changed (see a later migration).
create table public.sign_review_log (
    id bigint generated always as identity primary key,
    sign_slug public.slug not null
        references public.signs (slug) on update restrict on delete restrict,
    -- Empty when the change was made without a signed-in user (for example in the SQL editor).
    actor_id uuid
        references auth.users (id) on update restrict on delete set null,
    event text not null
        constraint sign_review_log_event_valid
        check (event in ('review_requested', 'approved', 'returned_to_draft', 'clip_changed')),
    from_status text not null
        constraint sign_review_log_from_valid check (from_status in ('draft', 'in_review', 'approved')),
    to_status text not null
        constraint sign_review_log_to_valid check (to_status in ('draft', 'in_review', 'approved')),
    note text
        constraint sign_review_log_note_not_blank check (note is null or not private.is_blank(note)),
    at timestamptz not null default now()
);

create index sign_review_log_sign_slug_idx on public.sign_review_log (sign_slug, at desc);

-- Row level security on, and no access for the API roles. Grants and policies come later.
alter table public.units enable row level security;
alter table public.lessons enable row level security;
alter table public.signs enable row level security;
alter table public.lesson_signs enable row level security;
alter table public.team enable row level security;
alter table public.sign_review_log enable row level security;

revoke all on table
    public.units, public.lessons, public.signs, public.lesson_signs,
    public.team, public.sign_review_log
from anon, authenticated;
