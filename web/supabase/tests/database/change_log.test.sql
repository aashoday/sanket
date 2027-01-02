-- The change log (issue #261).
-- Run with: supabase test db

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT * FROM no_plan();

INSERT INTO auth.users (id, email) VALUES
    ('b2610000-0000-0000-0000-000000000002', 'change-log@example.test');

INSERT INTO public.team (user_id, is_maintainer, is_signer) VALUES
    ('b2610000-0000-0000-0000-000000000002', true, true);

-- Storage does not allow a direct SQL delete unless this is set.
SET LOCAL storage.allow_delete_query TO 'true';

-- The changes of a maintainer, as in the API.
SELECT set_config(
    'request.jwt.claims',
    '{"sub": "b2610000-0000-0000-0000-000000000002", "role": "authenticated"}',
    true
);

SELECT set_config('request.jwt.claim.sub', 'b2610000-0000-0000-0000-000000000002', true);

SET LOCAL ROLE authenticated;

INSERT INTO public.units (id, title, position) VALUES ('test-log-unit', 'Unit', 900001);
UPDATE public.units SET title = 'New unit' WHERE id = 'test-log-unit';
UPDATE public.units SET title = 'New unit' WHERE id = 'test-log-unit';
INSERT INTO public.lessons (id, unit_id, title, position)
VALUES ('test-log-lesson', 'test-log-unit', 'Lesson', 0);
INSERT INTO public.signs (slug, word, steps) VALUES ('test-log-sign', 'Sign', ARRAY['One']);
UPDATE public.signs SET word = 'New word', steps = ARRAY['One', 'Two'] WHERE slug = 'test-log-sign';
INSERT INTO public.lesson_signs (lesson_id, sign_slug, position)
VALUES ('test-log-lesson', 'test-log-sign', 0);
DELETE FROM public.lesson_signs WHERE lesson_id = 'test-log-lesson';
INSERT INTO storage.objects (bucket_id, name, metadata)
VALUES ('avatar', 'clips/test-log-sign.glb', '{"size": 1}');
UPDATE storage.objects SET metadata = '{"size": 2}' WHERE name = 'clips/test-log-sign.glb';

-- 1. Nobody uses the log through the API --------------------------------------------------------

SELECT throws_ok(statement, '42501', NULL, 'a maintainer and signer cannot run: ' || statement)
FROM unnest(ARRAY[
    'SELECT * FROM public.change_log',
    'INSERT INTO public.change_log (table_name, item, action) VALUES (''x'', ''x'', ''insert'')',
    'UPDATE public.change_log SET actor_id = NULL',
    'DELETE FROM public.change_log',
    'TRUNCATE public.change_log'
]) AS statement;

RESET ROLE;

SELECT ok(
    NOT has_table_privilege(r, 'public.change_log', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE')
    AND NOT has_any_column_privilege(r, 'public.change_log', 'SELECT, INSERT, UPDATE')
    AND NOT has_sequence_privilege(r, 'public.change_log_id_seq', 'USAGE, SELECT, UPDATE'),
    r || ' has no right on the log'
)
FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) AS r;

-- 2. Who, what, and the old and new values ------------------------------------------------------

SELECT results_eq(
    $$SELECT table_name, item, action, old_value ->> 'title', new_value ->> 'title'
      FROM public.change_log WHERE item IN ('test-log-unit', 'test-log-lesson') ORDER BY id$$,
    $$VALUES
        ('units', 'test-log-unit', 'insert', NULL, 'Unit'),
        ('units', 'test-log-unit', 'update', 'Unit', 'New unit'),
        ('lessons', 'test-log-lesson', 'insert', NULL, 'Lesson')$$,
    'units and lessons are logged, and a save without a change is not'
);

SELECT results_eq(
    $$SELECT old_value, new_value FROM public.change_log
      WHERE item = 'test-log-sign' AND action = 'update'$$,
    $$VALUES ('{"word": "Sign", "steps": ["One"]}'::jsonb,
              '{"word": "New word", "steps": ["One", "Two"]}'::jsonb)$$,
    'an update has only the columns that changed'
);

SELECT results_eq(
    $$SELECT action FROM public.change_log
      WHERE item = 'test-log-lesson/test-log-sign' ORDER BY id$$,
    $$VALUES ('insert'), ('delete')$$,
    'the signs of a lesson are logged'
);

SELECT results_eq(
    $$SELECT table_name, action, old_value #>> '{metadata,size}', new_value #>> '{metadata,size}'
      FROM public.change_log WHERE item = 'clips/test-log-sign.glb' ORDER BY id$$,
    $$VALUES ('objects', 'insert', NULL, '1'), ('objects', 'update', '1', '2')$$,
    'avatar files are logged'
);

SELECT is(
    (SELECT count(*) FROM public.change_log
     WHERE item LIKE '%test-log-%' AND actor_id IS DISTINCT FROM 'b2610000-0000-0000-0000-000000000002'),
    0::bigint,
    'each row has the account of the person'
);

-- 3. Changes without a sign-in ------------------------------------------------------------------

SELECT set_config('request.jwt.claims', '', true), set_config('request.jwt.claim.sub', '', true);

DELETE FROM public.signs WHERE slug = 'test-log-sign';

SELECT results_eq(
    $$SELECT actor_id, old_value ->> 'word', new_value FROM public.change_log
      WHERE item = 'test-log-sign' AND action = 'delete'$$,
    $$VALUES (NULL::uuid, 'New word', NULL::jsonb)$$,
    'a delete in the SQL editor is logged, with the last values'
);

DELETE FROM storage.objects WHERE name = 'clips/test-log-sign.glb';

SELECT results_eq(
    $$SELECT actor_id, old_value #>> '{metadata,size}' FROM public.change_log
      WHERE item = 'clips/test-log-sign.glb' AND action = 'delete'$$,
    $$VALUES (NULL::uuid, '2')$$,
    'a delete of a file is logged'
);

-- Storage writes the row of an upload without the sign-in, but with the owner.
INSERT INTO storage.objects (bucket_id, name, owner_id)
VALUES ('avatar', 'clips/test-log-owner.glb', 'b2610000-0000-0000-0000-000000000002');

INSERT INTO storage.objects (bucket_id, name, owner_id)
VALUES ('avatar', 'clips/test-log-other.glb', 'not an account');

SELECT results_eq(
    $$SELECT actor_id FROM public.change_log
      WHERE item IN ('clips/test-log-owner.glb', 'clips/test-log-other.glb') ORDER BY id$$,
    $$VALUES ('b2610000-0000-0000-0000-000000000002'::uuid), (NULL)$$,
    'an upload without a sign-in has the owner of the file'
);

-- A deleted account stays in the log.
DELETE FROM auth.users WHERE id = 'b2610000-0000-0000-0000-000000000002';

SELECT isnt_empty(
    $$SELECT 1 FROM public.change_log
      WHERE item = 'test-log-unit' AND actor_id = 'b2610000-0000-0000-0000-000000000002'$$,
    'the log keeps the account after it is deleted'
);

SELECT * FROM finish();

ROLLBACK;
