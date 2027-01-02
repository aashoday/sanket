
-- Table rules and access rules (issue #166).
-- Run with: supabase test db

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT * FROM no_plan();

-- Helpers --------------------------------------------------------------------

CREATE SCHEMA tests;

GRANT USAGE ON SCHEMA tests TO anon, authenticated;

CREATE FUNCTION tests.act_as(p_uid uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    PERFORM set_config(
        'request.jwt.claims',
        json_build_object('sub', p_uid, 'role', 'authenticated')::text,
        true
    );
    PERFORM set_config('request.jwt.claim.sub', p_uid::text, true);
    SET LOCAL ROLE authenticated;
END;
$$;

CREATE FUNCTION tests.act_as_anon()
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    PERFORM set_config(
        'request.jwt.claims',
        json_build_object('role', 'anon')::text,
        true
    );
    PERFORM set_config('request.jwt.claim.sub', '', true);
    SET LOCAL ROLE anon;
END;
$$;

CREATE FUNCTION tests.act_as_admin()
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    RESET ROLE;
    PERFORM set_config('request.jwt.claims', '', true);
    PERFORM set_config('request.jwt.claim.sub', '', true);
END;
$$;

-- Fixtures -------------------------------------------------------------------
-- Dedicated IDs and slugs prevent collisions with application seed data.

INSERT INTO auth.users (id, email) VALUES
    ('a0000000-0000-0000-0000-000000000001', 'maintainer@example.test'),
    ('a0000000-0000-0000-0000-000000000002', 'signer@example.test'),
    ('a0000000-0000-0000-0000-000000000003', 'both@example.test'),
    ('a0000000-0000-0000-0000-000000000004', 'plain@example.test');

INSERT INTO public.team (user_id, is_maintainer, is_signer, public_name) VALUES
    ('a0000000-0000-0000-0000-000000000001', true, false, 'Mia Maintainer'),
    ('a0000000-0000-0000-0000-000000000002', false, true, 'Sam Signer'),
    ('a0000000-0000-0000-0000-000000000003', true, true, 'A fluent signer');

INSERT INTO public.units (id, title, position) VALUES
    ('test-access-u1', 'Unit one', 900001),
    ('test-access-u2', 'Unit two', 900002);

INSERT INTO public.lessons (id, unit_id, title, position) VALUES
    ('test-access-l1', 'test-access-u1', 'Lesson one', 0);

INSERT INTO public.signs (slug, word, clip_file, clip_version, steps) VALUES
    ('test-access-hello', 'Hello', 'test-access-hello.glb', 1, ARRAY['Step one']);

INSERT INTO public.signs (slug, word) VALUES
    ('test-access-thank-you', 'Thank you');

INSERT INTO public.lesson_signs (lesson_id, sign_slug, position) VALUES
    ('test-access-l1', 'test-access-hello', 0),
    ('test-access-l1', 'test-access-thank-you', 1);

-- 1. Table constraints --------------------------------------------------------

SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word) VALUES ('Bad Slug', 'x')$$,
    '23514', NULL,
    'a slug with a capital letter and a space is refused'
);

SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word) VALUES ('a--b', 'x')$$,
    '23514', NULL,
    'a slug with two hyphens is refused'
);

SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word) VALUES ('blank', '   ')$$,
    '23514', NULL,
    'a word that is only spaces is refused'
);

SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word, steps)
      VALUES ('blank-step', 'x', ARRAY['ok', '  '])$$,
    '23514', NULL,
    'a step that is only spaces is refused'
);

SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word, steps)
      VALUES ('tab-step', 'x', ARRAY[E'\t\n'])$$,
    '23514', NULL,
    'a step that is only tabs and newlines is refused'
);

SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word, steps)
      VALUES ('nested-step', 'x', ARRAY[ARRAY['Step']])$$,
    '23514', NULL,
    'steps with two dimensions are refused'
);

SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word, clip_file, clip_version)
      VALUES ('abc', 'x', 'wrong.glb', 1)$$,
    '23514', NULL,
    'a clip file must be named after the sign'
);

SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word, clip_file)
      VALUES ('abd', 'x', 'abd.glb')$$,
    '23514', NULL,
    'a clip file needs a version'
);

SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word, clip_file, clip_version)
      VALUES ('abe', 'x', 'abe.glb', 0)$$,
    '23514', NULL,
    'a clip version must be positive'
);

SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word, status)
      VALUES ('abf', 'x', 'approved')$$,
    '23514', NULL,
    'an approved sign needs a clip, a reviewer and a step'
);

SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word, status)
      VALUES ('abg', 'x', 'in_review')$$,
    '23514', NULL,
    'a sign in review needs a clip'
);

SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word, reviewer)
      VALUES ('abh', 'x', 'Someone')$$,
    '23514', NULL,
    'a draft cannot have a reviewer'
);

SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word, status)
      VALUES ('abi', 'x', 'published')$$,
    '23514', NULL,
    'an unknown status is refused'
);

SELECT lives_ok(
    $$INSERT INTO public.signs (slug, word, clip_file, clip_version, steps)
      VALUES ('test-access-good-sign', 'Good', 'test-access-good-sign.glb', 1, ARRAY['One step'])$$,
    'a valid sign is accepted'
);

SELECT throws_ok(
    $$INSERT INTO public.lessons (id, unit_id, title, position)
      VALUES ('test-access-l9', 'nonexistent-unit', 'Lost', 0)$$,
    '23503', NULL,
    'a lesson needs a unit that exists'
);

SELECT throws_ok(
    $$INSERT INTO public.lesson_signs (lesson_id, sign_slug, position)
      VALUES ('test-access-l1', 'test-access-hello', 5)$$,
    '23505', NULL,
    'a sign is only once in one lesson'
);

UPDATE public.units
SET position = CASE
    WHEN id = 'test-access-u1' THEN 900002
    WHEN id = 'test-access-u2' THEN 900001
END
WHERE id IN ('test-access-u1', 'test-access-u2');

SELECT lives_ok(
    $$SET CONSTRAINTS ALL IMMEDIATE$$,
    'two units can swap their positions in one transaction'
);

-- 2. Anonymous visitors -------------------------------------------------------

SELECT tests.act_as_anon();

SELECT is(
    (SELECT count(*) FROM public.units
     WHERE id IN ('test-access-u1', 'test-access-u2')),
    2::bigint,
    'anyone can read units'
);

SELECT is(
    (SELECT count(*) FROM public.lessons
     WHERE id = 'test-access-l1'),
    1::bigint,
    'anyone can read lessons'
);

SELECT is(
    (SELECT count(*) FROM public.lesson_signs
     WHERE lesson_id = 'test-access-l1'),
    2::bigint,
    'anyone can read the signs of a lesson'
);

SELECT is(
    (SELECT count(slug) FROM public.signs
     WHERE slug IN ('test-access-hello', 'test-access-thank-you')),
    2::bigint,
    'anyone can read the public columns of signs'
);

SELECT throws_ok(
    $$SELECT * FROM public.signs$$,
    '42501', NULL,
    'select * on signs is refused on purpose'
);

SELECT throws_ok(
    $$SELECT reviewer_id FROM public.signs$$,
    '42501', NULL,
    'the reviewer account is private'
);

SELECT throws_ok(
    $$SELECT * FROM public.team$$,
    '42501', NULL,
    'the team list is private'
);

SELECT throws_ok(
    $$SELECT * FROM public.sign_review_log$$,
    '42501', NULL,
    'the review log is private'
);

SELECT throws_ok(
    $$INSERT INTO public.units (id, title, position)
      VALUES ('test-access-x', 'x', 900009)$$,
    '42501', NULL,
    'anyone who is not signed in cannot insert'
);

SELECT throws_ok(
    $$UPDATE public.units SET title = 'Hacked'
      WHERE id = 'test-access-u1'$$,
    '42501', NULL,
    'anyone who is not signed in cannot update'
);

SELECT throws_ok(
    $$DELETE FROM public.units
      WHERE id = 'test-access-u1'$$,
    '42501', NULL,
    'anyone who is not signed in cannot delete'
);

SELECT throws_ok(
    $$SELECT public.approve_sign('test-access-hello', now())$$,
    '42501', NULL,
    'anyone who is not signed in cannot call approve_sign'
);

SELECT throws_ok(
    $$SELECT public.request_review('test-access-hello')$$,
    '42501', NULL,
    'anyone who is not signed in cannot call request_review'
);

SELECT throws_ok(
    $$SELECT public.return_to_draft('test-access-hello')$$,
    '42501', NULL,
    'anyone who is not signed in cannot call return_to_draft'
);

-- 3. Signed-in person who is not on the team -------------------------------

SELECT tests.act_as('a0000000-0000-0000-0000-000000000004');

SELECT is(
    (SELECT count(*) FROM public.units
     WHERE id IN ('test-access-u1', 'test-access-u2')),
    2::bigint,
    'a person who is not on the team can read'
);

SELECT throws_ok(
    $$INSERT INTO public.units (id, title, position)
      VALUES ('test-access-x', 'x', 900009)$$,
    '42501', NULL,
    'a person who is not on the team cannot insert'
);

SELECT is_empty(
    $$UPDATE public.units SET title = 'Hacked'
      WHERE id = 'test-access-u1' RETURNING id$$,
    'a person who is not on the team changes no unit'
);

SELECT throws_ok(
    $$DELETE FROM public.units
      WHERE id = 'test-access-u1'$$,
    '42501', NULL,
    'a person who is not on the team cannot delete a unit'
);

SELECT is_empty(
    $$UPDATE public.signs SET word = 'Hacked'
      WHERE slug = 'test-access-hello' RETURNING slug$$,
    'a person who is not on the team changes no sign'
);

SELECT is(
    (SELECT count(*) FROM public.team),
    0::bigint,
    'a person who is not on the team sees no team row'
);

SELECT throws_ok(
    $$SELECT public.request_review('test-access-hello')$$,
    '42501', NULL,
    'a person who is not on the team cannot ask for a review'
);

-- 4. A maintainer -------------------------------------------------------------

SELECT tests.act_as('a0000000-0000-0000-0000-000000000001');

SELECT lives_ok(
    $$INSERT INTO public.units (id, title, position)
      VALUES ('test-access-u3', 'Unit three', 900003)$$,
    'a maintainer can add a unit'
);

SELECT lives_ok(
    $$INSERT INTO public.lessons (id, unit_id, title, position)
      VALUES ('test-access-l2', 'test-access-u3', 'Lesson two', 0)$$,
    'a maintainer can add a lesson'
);

SELECT lives_ok(
    $$INSERT INTO public.signs (slug, word, steps)
      VALUES ('test-access-new-sign', 'New', ARRAY['One'])$$,
    'a maintainer can add a sign'
);

SELECT lives_ok(
    $$INSERT INTO public.lesson_signs (lesson_id, sign_slug, position)
      VALUES ('test-access-l2', 'test-access-new-sign', 0)$$,
    'a maintainer can put a sign in a lesson'
);

SELECT lives_ok(
    $$UPDATE public.signs SET word = 'Hello!'
      WHERE slug = 'test-access-hello'$$,
    'a maintainer can change the content of a sign'
);

SELECT throws_ok(
    $$UPDATE public.signs SET status = 'approved'
      WHERE slug = 'test-access-hello'$$,
    '42501', NULL,
    'a maintainer cannot set the status directly'
);

SELECT throws_ok(
    $$UPDATE public.signs SET reviewer = 'Fake'
      WHERE slug = 'test-access-hello'$$,
    '42501', NULL,
    'a maintainer cannot write a reviewer name'
);

SELECT throws_ok(
    $$UPDATE public.signs SET reviewer_id = 'a0000000-0000-0000-0000-000000000002'
      WHERE slug = 'test-access-hello'$$,
    '42501', NULL,
    'a maintainer cannot write a reviewer account'
);

SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word, status)
      VALUES ('test-access-sneaky', 'x', 'approved')$$,
    '42501', NULL,
    'a maintainer cannot add a sign that is already approved'
);

SELECT is(
    (SELECT count(*) FROM public.team),
    1::bigint,
    'a maintainer sees only their own team row'
);


SELECT throws_ok(
    $$INSERT INTO public.team (user_id, is_signer)
      VALUES ('a0000000-0000-0000-0000-000000000004', true)$$,
    '42501', NULL,
    'a maintainer cannot add a signer'
);

SELECT throws_ok(
    $$UPDATE public.team SET is_signer = true
      WHERE user_id = 'a0000000-0000-0000-0000-000000000001'$$,
    '42501', NULL,
    'a maintainer cannot make themselves a signer'
);

SELECT throws_ok(
    $$DELETE FROM public.lessons WHERE id = 'test-access-l2'$$,
    '42501', NULL,
    'a maintainer cannot delete a lesson'
);

SELECT tests.act_as_admin();

SELECT lives_ok(
    $$DELETE FROM public.lessons WHERE id = 'test-access-l2'$$,
    'the owner of the project can delete a lesson'
);

SELECT is(
    (SELECT count(*) FROM public.lesson_signs
     WHERE lesson_id = 'test-access-l2'),
    0::bigint,
    'the signs of a deleted lesson are removed from it'
);

SELECT * FROM finish();

ROLLBACK;
