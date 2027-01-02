-- Storage cases for every role (issue #263).
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT * FROM no_plan();

CREATE SCHEMA tests;
GRANT USAGE ON SCHEMA tests TO anon, authenticated;

CREATE FUNCTION tests.act_as(p_uid uuid, p_role text DEFAULT 'authenticated')
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    PERFORM set_config('request.jwt.claims',
        json_build_object('sub', p_uid, 'role', p_role)::text, true);
    PERFORM set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), true);
    PERFORM set_config('role', p_role, true);
END;
$$;

INSERT INTO auth.users (id, email) VALUES
    ('b0000000-0000-0000-0000-000000000001', 's3-maint@example.test'),
    ('b0000000-0000-0000-0000-000000000002', 's3-signer@example.test'),
    ('b0000000-0000-0000-0000-000000000003', 's3-removed@example.test');

INSERT INTO public.team (user_id, is_maintainer, is_signer, public_name) VALUES
    ('b0000000-0000-0000-0000-000000000001', true, false, 'S3 Maintainer'),
    ('b0000000-0000-0000-0000-000000000002', false, true, 'S3 Signer'),
    ('b0000000-0000-0000-0000-000000000003', true, true, 'S3 Removed');

SET LOCAL storage.allow_delete_query TO 'true';

INSERT INTO storage.objects (bucket_id, name) VALUES
    ('avatar', 'clips/s3-free.glb'),
    ('avatar', 'clips/s3-approved.glb');

INSERT INTO public.signs (slug, word, clip_file, clip_version, steps, status) VALUES
    ('s3-approved', 'x', 's3-approved.glb', 1, ARRAY['One'], 'in_review'),
    ('s3-missing', 'x', 's3-missing.glb', 1, ARRAY['One'], 'in_review');

-- The removed person has access before removal.
SELECT tests.act_as('b0000000-0000-0000-0000-000000000003');
SELECT isnt_empty(
    $$SELECT 1 FROM storage.objects WHERE name = 'clips/s3-free.glb'$$,
    'before removal: can list');
RESET ROLE;
DELETE FROM public.team WHERE user_id = 'b0000000-0000-0000-0000-000000000003';

-- Denials: anon, signer, removed person.
CREATE FUNCTION tests.denied(p_label text)
RETURNS SETOF text LANGUAGE plpgsql AS $$
BEGIN
    RETURN NEXT is_empty(
        $q$SELECT name FROM storage.objects WHERE bucket_id = 'avatar'$q$,
        p_label || ': cannot list');
    RETURN NEXT throws_ok(
        $q$INSERT INTO storage.objects (bucket_id, name)
           VALUES ('avatar', 'clips/s3-new.glb')$q$,
        '42501', NULL, p_label || ': cannot upload');
    RETURN NEXT is_empty(
        $q$UPDATE storage.objects SET metadata = '{}'::jsonb
           WHERE name = 'clips/s3-free.glb' RETURNING name$q$,
        p_label || ': cannot replace');
    RETURN NEXT is_empty(
        $q$DELETE FROM storage.objects
           WHERE name = 'clips/s3-free.glb' RETURNING name$q$,
        p_label || ': cannot delete');
END;
$$;

SELECT tests.act_as(NULL, 'anon');
SELECT * FROM tests.denied('visitor');
RESET ROLE;
SELECT tests.act_as('b0000000-0000-0000-0000-000000000002');
SELECT * FROM tests.denied('signer');
RESET ROLE;
SELECT tests.act_as('b0000000-0000-0000-0000-000000000003');
SELECT * FROM tests.denied('removed person');
RESET ROLE;

-- Approve one sign, then test the lock as maintainer.
SELECT tests.act_as('b0000000-0000-0000-0000-000000000002');
SELECT public.approve_sign('s3-approved',
    (SELECT updated_at FROM public.signs WHERE slug = 's3-approved'));
RESET ROLE;
SELECT tests.act_as('b0000000-0000-0000-0000-000000000001');

SELECT is_empty(
    $$UPDATE storage.objects SET metadata = '{}'::jsonb
      WHERE name = 'clips/s3-approved.glb' RETURNING name$$,
    'an approved clip cannot be replaced');
SELECT is_empty(
    $$DELETE FROM storage.objects
      WHERE name = 'clips/s3-approved.glb' RETURNING name$$,
    'an approved clip cannot be deleted');
SELECT throws_ok(
    $$INSERT INTO storage.objects (bucket_id, name)
      VALUES ('avatar', 'clips/s3-missing.glb')$$,
    '42501', NULL, 'a locked name cannot be uploaded');
SELECT throws_ok(
    $$UPDATE storage.objects SET name = 'clips/s3-missing.glb'
      WHERE name = 'clips/s3-free.glb'$$,
    '42501', NULL, 'a file cannot be renamed to a locked name');
SELECT throws_ok(
    $$INSERT INTO storage.objects (bucket_id, name)
      VALUES ('avatar', 'model/s3.txt')$$,
    '42501', NULL, 'a model that is not .glb is refused');

RESET ROLE;
SELECT results_eq(
    $$SELECT count(*) FROM storage.objects
      WHERE name IN ('clips/s3-free.glb', 'clips/s3-approved.glb')$$,
    $$VALUES (2::bigint)$$,
    'both files survived');

SELECT * FROM finish();
ROLLBACK;
