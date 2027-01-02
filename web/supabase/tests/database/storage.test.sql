
-- Storage access and upload rules (issue #166).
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
-- Same test identities as the access and review tests.
-- Their transactions roll back independently.

INSERT INTO auth.users (id, email) VALUES
    ('a0000000-0000-0000-0000-000000000001', 'maintainer@example.test'),
    ('a0000000-0000-0000-0000-000000000002', 'signer@example.test'),
    ('a0000000-0000-0000-0000-000000000003', 'both@example.test'),
    ('a0000000-0000-0000-0000-000000000004', 'plain@example.test');

INSERT INTO public.team (user_id, is_maintainer, is_signer, public_name) VALUES
    ('a0000000-0000-0000-0000-000000000001', true, false, 'Mia Maintainer'),
    ('a0000000-0000-0000-0000-000000000002', false, true, 'Sam Signer'),
    ('a0000000-0000-0000-0000-000000000003', true, true, 'A fluent signer');

-- Storage does not allow a direct SQL delete unless this is set.
SET LOCAL storage.allow_delete_query TO 'true';

-- Dedicated object names prevent collisions with existing bucket contents.
-- The paths retain the same clips/ and model/ structure being tested.

-- 1. Bucket configuration ----------------------------------------------------

SELECT results_eq(
    $$SELECT public, file_size_limit
      FROM storage.buckets
      WHERE id = 'avatar'$$,
    $$VALUES (true, 5242880::bigint)$$,
    'the avatar bucket is public and has a 5 MB limit'
);

SELECT results_eq(
    $$SELECT allowed_mime_types
      FROM storage.buckets
      WHERE id = 'avatar'$$,
    $$VALUES (ARRAY['model/gltf-binary', 'application/octet-stream'])$$,
    'the bucket only accepts glTF binary files'
);

-- 2. Nobody but a maintainer can add a file ----------------------------------

SELECT tests.act_as_anon();

SELECT throws_ok(
    $$INSERT INTO storage.objects (bucket_id, name)
      VALUES ('avatar', 'clips/test-storage-hello.glb')$$,
    '42501', NULL,
    'anyone who is not signed in cannot upload'
);

SELECT tests.act_as('a0000000-0000-0000-0000-000000000004');

SELECT throws_ok(
    $$INSERT INTO storage.objects (bucket_id, name)
      VALUES ('avatar', 'clips/test-storage-hello.glb')$$,
    '42501', NULL,
    'a person who is not on the team cannot upload'
);

SELECT tests.act_as('a0000000-0000-0000-0000-000000000002');

SELECT throws_ok(
    $$INSERT INTO storage.objects (bucket_id, name)
      VALUES ('avatar', 'clips/test-storage-hello.glb')$$,
    '42501', NULL,
    'a signer who is not a maintainer cannot upload'
);

-- 3. A maintainer can add files with the right names -------------------------

SELECT tests.act_as('a0000000-0000-0000-0000-000000000001');

SELECT lives_ok(
    $$INSERT INTO storage.objects (bucket_id, name)
      VALUES ('avatar', 'clips/test-storage-hello.glb')$$,
    'a maintainer can upload a clip named after a slug'
);

SELECT throws_ok(
    $$INSERT INTO storage.objects (bucket_id, name)
      VALUES ('avatar', 'model/test-storage-avatar.glb')$$,
    '42501', NULL,
    'a maintainer cannot upload an avatar model'
);

-- The owner of the project adds it in the dashboard.
SELECT tests.act_as_admin();
INSERT INTO storage.objects (bucket_id, name)
VALUES ('avatar', 'model/test-storage-avatar.glb');
SELECT tests.act_as('a0000000-0000-0000-0000-000000000001');

SELECT throws_ok(
    $$INSERT INTO storage.objects (bucket_id, name)
      VALUES ('avatar', 'clips/Test-storage-hello.glb')$$,
    '42501', NULL,
    'a clip name with a capital letter is refused'
);

SELECT throws_ok(
    $$INSERT INTO storage.objects (bucket_id, name)
      VALUES ('avatar', 'clips/test-storage-hello.txt')$$,
    '42501', NULL,
    'a clip that is not a .glb file is refused'
);

SELECT throws_ok(
    $$INSERT INTO storage.objects (bucket_id, name)
      VALUES ('avatar', 'clips/a--b.glb')$$,
    '42501', NULL,
    'a clip name with two hyphens is refused'
);

SELECT throws_ok(
    $$INSERT INTO storage.objects (bucket_id, name)
      VALUES ('avatar', 'clips/sub/test-storage-hello.glb')$$,
    '42501', NULL,
    'a clip in a sub folder is refused'
);

SELECT throws_ok(
    $$INSERT INTO storage.objects (bucket_id, name)
      VALUES ('avatar', 'other/test-storage-hello.glb')$$,
    '42501', NULL,
    'a file outside clips is refused'
);

SELECT throws_ok(
    $$INSERT INTO storage.objects (bucket_id, name)
      VALUES ('other-bucket', 'clips/test-storage-hello.glb')$$,
    '42501', NULL,
    'a maintainer has no rights in other buckets'
);

SELECT is(
    (SELECT count(*)
     FROM storage.objects
     WHERE bucket_id = 'avatar'
       AND name IN (
           'clips/test-storage-hello.glb',
           'model/test-storage-avatar.glb'
       )),
    2::bigint,
    'a maintainer sees the 2 files'
);

-- 4. Replace and delete -------------------------------------------------------

SELECT lives_ok(
    $$UPDATE storage.objects
      SET metadata = '{"size": 1}'::jsonb
      WHERE bucket_id = 'avatar'
        AND name = 'clips/test-storage-hello.glb'$$,
    'a maintainer can replace a file'
);

SELECT throws_ok(
    $$UPDATE storage.objects
      SET name = 'bad/test-storage-hello.glb'
      WHERE bucket_id = 'avatar'
        AND name = 'clips/test-storage-hello.glb'$$,
    '42501', NULL,
    'a maintainer cannot rename a file to a bad name'
);

SELECT throws_ok(
    $$UPDATE storage.objects
      SET name = 'model/test-storage-hello.glb'
      WHERE bucket_id = 'avatar'
        AND name = 'clips/test-storage-hello.glb'$$,
    '42501', NULL,
    'a maintainer cannot turn a clip into a model'
);

SELECT is_empty(
    $$UPDATE storage.objects
      SET metadata = '{}'::jsonb
      WHERE bucket_id = 'avatar'
        AND name = 'model/test-storage-avatar.glb'
      RETURNING name$$,
    'a maintainer cannot replace an avatar model'
);

SELECT is_empty(
    $$DELETE FROM storage.objects
      WHERE bucket_id = 'avatar'
        AND name = 'model/test-storage-avatar.glb'
      RETURNING name$$,
    'a maintainer cannot delete an avatar model'
);

-- 5. Non-maintainers cannot list, replace or delete --------------------------

SELECT tests.act_as_anon();

SELECT is(
    (SELECT count(*)
     FROM storage.objects
     WHERE bucket_id = 'avatar'
       AND name IN (
           'clips/test-storage-hello.glb',
           'model/test-storage-avatar.glb'
       )),
    0::bigint,
    'anyone who is not signed in cannot list the files (a download by address still works)'
);

SELECT tests.act_as('a0000000-0000-0000-0000-000000000004');

SELECT is(
    (SELECT count(*)
     FROM storage.objects
     WHERE bucket_id = 'avatar'
       AND name IN (
           'clips/test-storage-hello.glb',
           'model/test-storage-avatar.glb'
       )),
    0::bigint,
    'a person who is not on the team cannot list the files'
);

SELECT is_empty(
    $$UPDATE storage.objects
      SET metadata = '{}'::jsonb
      WHERE bucket_id = 'avatar'
        AND name = 'clips/test-storage-hello.glb'
      RETURNING name$$,
    'a person who is not on the team replaces no file'
);

SELECT is_empty(
    $$DELETE FROM storage.objects
      WHERE bucket_id = 'avatar'
        AND name = 'clips/test-storage-hello.glb'
      RETURNING name$$,
    'a person who is not on the team deletes no file'
);

-- 6. A maintainer can delete a file ------------------------------------------

SELECT tests.act_as('a0000000-0000-0000-0000-000000000001');

SELECT lives_ok(
    $$DELETE FROM storage.objects
      WHERE bucket_id = 'avatar'
        AND name = 'clips/test-storage-hello.glb'$$,
    'a maintainer can delete a file'
);

SELECT is(
    (SELECT count(*)
     FROM storage.objects
     WHERE bucket_id = 'avatar'
       AND name IN (
           'clips/test-storage-hello.glb',
           'model/test-storage-avatar.glb'
       )),
    1::bigint,
    'one file is left'
);

-- 7. The clip of a sign in review or approved is locked ----------------------
SELECT tests.act_as_admin();
INSERT INTO storage.objects (bucket_id, name)
VALUES ('avatar', 'clips/test-storage-locked.glb');
INSERT INTO public.signs (slug, word, clip_file, clip_version, steps, status)
VALUES ('test-storage-locked', 'x', 'test-storage-locked.glb', 1, ARRAY['One'], 'in_review');
SELECT tests.act_as('a0000000-0000-0000-0000-000000000001');
SELECT is_empty(
    $$UPDATE storage.objects
      SET metadata = '{}'::jsonb
      WHERE bucket_id = 'avatar' AND name = 'clips/test-storage-locked.glb'
      RETURNING name$$,
    'a locked clip cannot be replaced'
);
SELECT is_empty(
    $$DELETE FROM storage.objects
      WHERE bucket_id = 'avatar' AND name = 'clips/test-storage-locked.glb'
      RETURNING name$$,
    'a locked clip cannot be deleted'
);
SELECT public.return_to_draft('test-storage-locked');
SELECT isnt_empty(
    $$DELETE FROM storage.objects
      WHERE bucket_id = 'avatar' AND name = 'clips/test-storage-locked.glb'
      RETURNING name$$,
    'after return_to_draft, the clip can be deleted'
);

SELECT * FROM finish();

ROLLBACK;
