-- Limits for the texts of the course (issue #261).
-- Run with: supabase test db

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT * FROM no_plan();

INSERT INTO auth.users (id, email) VALUES
    ('b2610000-0000-0000-0000-000000000001', 'limits@example.test');

INSERT INTO public.team (user_id, is_maintainer) VALUES
    ('b2610000-0000-0000-0000-000000000001', true);

INSERT INTO public.units (id, title, position) VALUES ('test-limits-u1', 'Unit', 900001);

INSERT INTO public.lessons (id, unit_id, title, position) VALUES
    ('test-limits-l1', 'test-limits-u1', 'Lesson', 0);

INSERT INTO public.signs (slug, word, steps, clip_file, clip_version) VALUES
    ('test-limits-s1', 'Sign', ARRAY['Step'], 'test-limits-s1.glb', 1);

UPDATE public.signs SET status = 'in_review' WHERE slug = 'test-limits-s1';

-- A maintainer, as in the API.
SELECT set_config(
    'request.jwt.claims',
    '{"sub": "b2610000-0000-0000-0000-000000000001", "role": "authenticated"}',
    true
);

SELECT set_config('request.jwt.claim.sub', 'b2610000-0000-0000-0000-000000000001', true);

SET LOCAL ROLE authenticated;

-- 1. The longest allowed text is accepted, and one more character is refused -------------------

SELECT lives_ok(
    format('UPDATE public.%I SET %I = repeat(''é'', %s)', t, c, n),
    format('%s.%s can have %s characters', t, c, n)
)
FROM (VALUES
    ('units', 'title', 80), ('lessons', 'title', 80), ('signs', 'word', 60),
    ('signs', 'include_class', 60), ('signs', 'regional_note', 500)
) AS v (t, c, n);

SELECT throws_like(
    format('UPDATE public.%I SET %I = repeat(''é'', %s)', t, c, n + 1),
    format('%%"%s_%s_length"%%', t, c),
    format('%s.%s cannot have %s characters', t, c, n + 1)
)
FROM (VALUES
    ('units', 'title', 80), ('lessons', 'title', 80), ('signs', 'word', 60),
    ('signs', 'include_class', 60), ('signs', 'regional_note', 500)
) AS v (t, c, n);

SELECT lives_ok(
    $$UPDATE public.signs SET steps = array_fill(repeat('a', 300), ARRAY[12])$$,
    'a sign can have 12 steps of 300 characters'
);

SELECT throws_like(
    $$UPDATE public.signs SET steps = array_fill('a'::text, ARRAY[13])$$,
    '%"signs_steps_count"%',
    'a sign cannot have 13 steps'
);

SELECT throws_like(
    $$UPDATE public.signs SET steps = ARRAY['ok', repeat('a', 301)]$$,
    '%"signs_steps_length"%',
    'a step cannot have 301 characters'
);

SELECT lives_ok(
    $$INSERT INTO public.signs (slug, word) VALUES (repeat('a', 60), 'x')$$,
    'a slug can have 60 characters'
);

SELECT throws_like(
    $$INSERT INTO public.signs (slug, word) VALUES (repeat('a', 61), 'x')$$,
    '%"slug_length"%',
    'a slug cannot have 61 characters'
);

-- 2. Characters -------------------------------------------------------------------------------

SELECT throws_like(
    format('UPDATE public.signs SET word = %L', 'a' || chr(code) || 'b'),
    '%"signs_word_characters"%',
    format('the character U+%s is refused', upper(lpad(to_hex(code), 4, '0')))
)
FROM unnest(ARRAY[
    1, 9, 10, 13, 27, 31, 127, 159, 1564, 8206, 8207, 8232, 8233, 8234, 8238, 8294, 8297
]) AS code;

SELECT throws_like(
    format('UPDATE public.%I SET %I = %L', t, c, 'a' || chr(8238) || 'b'),
    format('%%"%s_%s_characters"%%', t, c),
    format('%s.%s cannot turn the text around', t, c)
)
FROM (VALUES
    ('units', 'title'), ('lessons', 'title'), ('signs', 'include_class'),
    ('signs', 'regional_note')
) AS v (t, c);

SELECT throws_like(
    $$UPDATE public.signs SET steps = ARRAY['ok', 'a' || chr(8238) || 'b']$$,
    '%"signs_steps_characters"%',
    'a step cannot turn the text around'
);

SELECT lives_ok(
    format('UPDATE public.signs SET word = %L', word),
    format('%s is accepted', word)
)
FROM unnest(ARRAY['Thank you (formal) – 2', 'नमस्ते', 'क्' || chr(8205) || 'ष', '👋🏽']) AS word;

-- 3. The note of "Back to draft" ------------------------------------------------------------------

RESET ROLE;

UPDATE public.signs SET status = 'in_review' WHERE slug = 'test-limits-s1';

SET LOCAL ROLE authenticated;

SELECT throws_like(
    $$SELECT public.return_to_draft('test-limits-s1', repeat('a', 501))$$,
    '%"sign_review_log_note_length"%',
    'a note cannot have 501 characters'
);

SELECT throws_like(
    $$SELECT public.return_to_draft('test-limits-s1', 'a' || chr(8238) || 'b')$$,
    '%"sign_review_log_note_characters"%',
    'a note cannot turn the text around'
);

SELECT lives_ok(
    $$SELECT public.return_to_draft('test-limits-s1', E'One\r\n\tTwo' || repeat('a', 480))$$,
    'a note can have line breaks'
);

-- 4. The public name of a signer ------------------------------------------------------------------

RESET ROLE;

SELECT throws_like(
    $$UPDATE public.team SET public_name = repeat('a', 61)$$,
    '%"team_public_name_length"%',
    'a public name cannot have 61 characters'
);

SELECT throws_like(
    $$UPDATE public.team SET public_name = 'a' || chr(8238) || 'b'$$,
    '%"team_public_name_characters"%',
    'a public name cannot turn the text around'
);

SELECT * FROM finish();

ROLLBACK;
