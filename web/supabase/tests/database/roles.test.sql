-- Role matrix for every public table and review function (issue #263).
-- Run with: supabase test db

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT * FROM no_plan();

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

INSERT INTO auth.users (id, email) VALUES
    ('c2630000-0000-0000-0000-000000000001', 'role-maintainer@example.test'),
    ('c2630000-0000-0000-0000-000000000002', 'role-signer@example.test'),
    ('c2630000-0000-0000-0000-000000000003', 'role-non-team@example.test'),
    ('c2630000-0000-0000-0000-000000000004', 'role-removed@example.test');

INSERT INTO public.team (user_id, is_maintainer, is_signer, public_name) VALUES
    ('c2630000-0000-0000-0000-000000000001', true, false, 'Maintainer Fixture'),
    ('c2630000-0000-0000-0000-000000000002', false, true, 'Signer Fixture'),
    ('c2630000-0000-0000-0000-000000000004', true, true, 'Removed Fixture');

DELETE FROM public.team
WHERE user_id = 'c2630000-0000-0000-0000-000000000004';

INSERT INTO public.units (id, title, position)
VALUES ('role-matrix-unit', 'Untouched unit', 9263001);

INSERT INTO public.lessons (id, unit_id, title, position)
VALUES ('role-matrix-lesson', 'role-matrix-unit', 'Untouched lesson', 0);

INSERT INTO public.signs (slug, word, steps)
VALUES ('role-matrix-sign', 'Untouched sign', ARRAY['One step']);

INSERT INTO public.signs (
    slug, word, clip_file, clip_version, steps, status, reviewer, reviewer_id
) VALUES (
    'role-matrix-approved', 'Approved sign', 'role-matrix-approved.glb', 1,
    ARRAY['One step'], 'approved', 'Signer Fixture',
    'c2630000-0000-0000-0000-000000000002'
);

INSERT INTO public.signs (slug, word, clip_file, clip_version, steps, status, updated_at)
VALUES
    ('role-matrix-request', 'Request review', 'role-matrix-request.glb', 1,
     ARRAY['One step'], 'draft', now()),
    ('role-matrix-approve', 'Approve sign', 'role-matrix-approve.glb', 1,
     ARRAY['One step'], 'in_review', now()),
    ('role-matrix-return-maint', 'Return by maintainer', 'role-matrix-return-maint.glb', 1,
     ARRAY['One step'], 'in_review', now()),
    ('role-matrix-return-signer', 'Return by signer', 'role-matrix-return-signer.glb', 1,
     ARRAY['One step'], 'in_review', now());

INSERT INTO public.lesson_signs (lesson_id, sign_slug, position)
VALUES ('role-matrix-lesson', 'role-matrix-sign', 0);

INSERT INTO public.sign_review_log (
    sign_slug, actor_id, event, from_status, to_status
) VALUES (
    'role-matrix-approved',
    'c2630000-0000-0000-0000-000000000002',
    'approved', 'in_review', 'approved'
);

-- The visitor can read course content, but cannot write any public table.
SELECT tests.act_as_anon();

SELECT is((SELECT count(*) FROM public.units WHERE id = 'role-matrix-unit'), 1::bigint,
          'visitor reads units');
SELECT is((SELECT count(*) FROM public.lessons WHERE id = 'role-matrix-lesson'), 1::bigint,
          'visitor reads lessons');
SELECT is((SELECT count(*) FROM public.lesson_signs
           WHERE lesson_id = 'role-matrix-lesson'), 1::bigint,
          'visitor reads lesson_signs');
SELECT is((SELECT count(*) FROM public.signs WHERE slug = 'role-matrix-approved'), 1::bigint,
          'visitor reads public signs columns');
SELECT is((SELECT reviewer FROM public.signs WHERE slug = 'role-matrix-approved'),
          'Signer Fixture', 'visitor reads the public reviewer name');
SELECT throws_ok($$SELECT * FROM public.signs$$, '42501', NULL,
                 'visitor cannot read every signs column');
SELECT throws_ok($$SELECT reviewer_id FROM public.signs$$, '42501', NULL,
                 'visitor cannot read reviewer_id');
SELECT throws_ok($$SELECT * FROM public.team$$, '42501', NULL,
                 'visitor cannot read team');
SELECT throws_ok($$SELECT * FROM public.sign_review_log$$, '42501', NULL,
                 'visitor cannot read sign_review_log');

SELECT throws_ok(
    $$INSERT INTO public.units (id, title, position)
      VALUES ('role-anon-unit', 'x', 9263010)$$,
    '42501', NULL, 'visitor cannot insert units'
);
SELECT throws_ok(
    $$INSERT INTO public.lessons (id, unit_id, title, position)
      VALUES ('role-anon-lesson', 'role-matrix-unit', 'x', 10)$$,
    '42501', NULL, 'visitor cannot insert lessons'
);
SELECT throws_ok(
    $$INSERT INTO public.lesson_signs (lesson_id, sign_slug, position)
      VALUES ('role-matrix-lesson', 'role-matrix-sign', 10)$$,
    '42501', NULL, 'visitor cannot insert lesson_signs'
);
SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word)
      VALUES ('role-anon-sign', 'x')$$,
    '42501', NULL, 'visitor cannot insert signs'
);
SELECT throws_ok(
    $$INSERT INTO public.team (user_id, is_signer)
      VALUES ('c2630000-0000-0000-0000-000000000003', true)$$,
    '42501', NULL, 'visitor cannot insert team'
);
SELECT throws_ok(
    $$INSERT INTO public.sign_review_log
      (sign_slug, event, from_status, to_status)
      VALUES ('role-matrix-sign', 'review_requested', 'draft', 'in_review')$$,
    '42501', NULL, 'visitor cannot insert sign_review_log'
);

SELECT throws_ok(
    $$UPDATE public.units SET title = 'Changed' WHERE id = 'role-matrix-unit'$$,
    '42501', NULL, 'visitor cannot update units'
);
SELECT throws_ok(
    $$UPDATE public.lessons SET title = 'Changed' WHERE id = 'role-matrix-lesson'$$,
    '42501', NULL, 'visitor cannot update lessons'
);
SELECT throws_ok(
    $$UPDATE public.lesson_signs SET position = 1
      WHERE lesson_id = 'role-matrix-lesson' AND sign_slug = 'role-matrix-sign'$$,
    '42501', NULL, 'visitor cannot update lesson_signs'
);
SELECT throws_ok(
    $$UPDATE public.signs SET word = 'Changed' WHERE slug = 'role-matrix-sign'$$,
    '42501', NULL, 'visitor cannot update signs'
);
SELECT throws_ok($$UPDATE public.team SET is_signer = true$$, '42501', NULL,
                 'visitor cannot update team');
SELECT throws_ok($$UPDATE public.sign_review_log SET note = 'Changed'$$, '42501', NULL,
                 'visitor cannot update sign_review_log');

SELECT throws_ok($$DELETE FROM public.units WHERE id = 'role-matrix-unit'$$, '42501', NULL,
                 'visitor cannot delete units');
SELECT throws_ok($$DELETE FROM public.lessons WHERE id = 'role-matrix-lesson'$$, '42501', NULL,
                 'visitor cannot delete lessons');
SELECT throws_ok(
    $$DELETE FROM public.lesson_signs
      WHERE lesson_id = 'role-matrix-lesson' AND sign_slug = 'role-matrix-sign'$$,
    '42501', NULL, 'visitor cannot delete lesson_signs'
);
SELECT throws_ok($$DELETE FROM public.signs WHERE slug = 'role-matrix-sign'$$, '42501', NULL,
                 'visitor cannot delete signs');
SELECT throws_ok($$DELETE FROM public.team$$, '42501', NULL, 'visitor cannot delete team');
SELECT throws_ok($$DELETE FROM public.sign_review_log$$, '42501', NULL,
                 'visitor cannot delete sign_review_log');

SELECT throws_ok($$SELECT public.request_review('role-matrix-request')$$, '42501', NULL,
                 'visitor cannot call request_review');
SELECT throws_ok(
    $$SELECT public.approve_sign('role-matrix-approve', now())$$,
    '42501', NULL, 'visitor cannot call approve_sign'
);
SELECT throws_ok($$SELECT public.return_to_draft('role-matrix-return-maint')$$, '42501', NULL,
                 'visitor cannot call return_to_draft');

SELECT tests.act_as_admin();
SELECT is((SELECT title FROM public.units WHERE id = 'role-matrix-unit'),
          'Untouched unit', 'visitor write attempts left units unchanged');
SELECT is((SELECT title FROM public.lessons WHERE id = 'role-matrix-lesson'),
          'Untouched lesson', 'visitor write attempts left lessons unchanged');
SELECT is((SELECT position FROM public.lesson_signs
           WHERE lesson_id = 'role-matrix-lesson' AND sign_slug = 'role-matrix-sign'),
          0, 'visitor write attempts left lesson_signs unchanged');
SELECT is((SELECT word FROM public.signs WHERE slug = 'role-matrix-sign'),
          'Untouched sign', 'visitor write attempts left signs unchanged');
SELECT is((SELECT count(*) FROM public.team
           WHERE user_id IN (
               'c2630000-0000-0000-0000-000000000001',
               'c2630000-0000-0000-0000-000000000002',
               'c2630000-0000-0000-0000-000000000004'
           )), 2::bigint,
          'visitor write attempts left team unchanged');
SELECT is((SELECT count(*) FROM public.sign_review_log
           WHERE sign_slug = 'role-matrix-approved'), 1::bigint,
          'visitor write attempts left sign_review_log unchanged');

-- A signed-in account that is not on the team.
SELECT tests.act_as('c2630000-0000-0000-0000-000000000003');

SELECT is((SELECT count(*) FROM public.units WHERE id = 'role-matrix-unit'), 1::bigint,
          'non-team account reads units');
SELECT is((SELECT count(*) FROM public.lessons WHERE id = 'role-matrix-lesson'), 1::bigint,
          'non-team account reads lessons');
SELECT is((SELECT count(*) FROM public.lesson_signs
           WHERE lesson_id = 'role-matrix-lesson'), 1::bigint,
          'non-team account reads lesson_signs');
SELECT is((SELECT count(*) FROM public.signs WHERE slug = 'role-matrix-approved'), 1::bigint,
          'non-team account reads public signs columns');
SELECT is((SELECT reviewer FROM public.signs WHERE slug = 'role-matrix-approved'),
          'Signer Fixture', 'non-team account reads the public reviewer name');
SELECT throws_ok($$SELECT * FROM public.signs$$, '42501', NULL,
                 'non-team account cannot read every signs column');
SELECT throws_ok($$SELECT reviewer_id FROM public.signs$$, '42501', NULL,
                 'non-team account cannot read reviewer_id');
SELECT is((SELECT count(*) FROM public.team), 0::bigint,
          'non-team account sees no team rows');
SELECT is((SELECT count(*) FROM public.sign_review_log), 0::bigint,
          'non-team account sees no review-log rows');

SELECT throws_ok(
    $$INSERT INTO public.units (id, title, position)
      VALUES ('role-nonteam-unit', 'x', 9263011)$$,
    '42501', NULL, 'non-team account cannot insert units'
);
SELECT throws_ok(
    $$INSERT INTO public.lessons (id, unit_id, title, position)
      VALUES ('role-nonteam-lesson', 'role-matrix-unit', 'x', 11)$$,
    '42501', NULL, 'non-team account cannot insert lessons'
);
SELECT throws_ok(
    $$INSERT INTO public.lesson_signs (lesson_id, sign_slug, position)
      VALUES ('role-matrix-lesson', 'role-matrix-sign', 11)$$,
    '42501', NULL, 'non-team account cannot insert lesson_signs'
);
SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word)
      VALUES ('role-nonteam-sign', 'x')$$,
    '42501', NULL, 'non-team account cannot insert signs'
);
SELECT throws_ok(
    $$INSERT INTO public.team (user_id, is_signer)
      VALUES ('c2630000-0000-0000-0000-000000000003', true)$$,
    '42501', NULL, 'non-team account cannot insert team'
);
SELECT throws_ok(
    $$INSERT INTO public.sign_review_log
      (sign_slug, event, from_status, to_status)
      VALUES ('role-matrix-sign', 'review_requested', 'draft', 'in_review')$$,
    '42501', NULL, 'non-team account cannot insert sign_review_log'
);

SELECT is_empty(
    $$UPDATE public.units SET title = 'Changed' WHERE id = 'role-matrix-unit' RETURNING id$$,
    'non-team account update affects no units'
);
SELECT is_empty(
    $$UPDATE public.lessons SET title = 'Changed'
      WHERE id = 'role-matrix-lesson' RETURNING id$$,
    'non-team account update affects no lessons'
);
SELECT is_empty(
    $$UPDATE public.lesson_signs SET position = 1
      WHERE lesson_id = 'role-matrix-lesson' AND sign_slug = 'role-matrix-sign'
      RETURNING lesson_id$$,
    'non-team account update affects no lesson_signs'
);
SELECT is_empty(
    $$UPDATE public.signs SET word = 'Changed'
      WHERE slug = 'role-matrix-sign' RETURNING slug$$,
    'non-team account update affects no signs'
);
SELECT throws_ok($$UPDATE public.team SET is_signer = true$$, '42501', NULL,
                 'non-team account cannot update team');
SELECT throws_ok($$UPDATE public.sign_review_log SET note = 'Changed'$$, '42501', NULL,
                 'non-team account cannot update sign_review_log');

SELECT is_empty($$DELETE FROM public.units WHERE id = 'role-matrix-unit' RETURNING id$$,
                'non-team account delete affects no units');
SELECT is_empty($$DELETE FROM public.lessons WHERE id = 'role-matrix-lesson' RETURNING id$$,
                'non-team account delete affects no lessons');
SELECT is_empty(
    $$DELETE FROM public.lesson_signs
      WHERE lesson_id = 'role-matrix-lesson' AND sign_slug = 'role-matrix-sign'
      RETURNING lesson_id$$,
    'non-team account delete affects no lesson_signs'
);
SELECT is_empty($$DELETE FROM public.signs WHERE slug = 'role-matrix-sign' RETURNING slug$$,
                'non-team account delete affects no signs');
SELECT throws_ok($$DELETE FROM public.team$$, '42501', NULL,
                 'non-team account cannot delete team');
SELECT throws_ok($$DELETE FROM public.sign_review_log$$, '42501', NULL,
                 'non-team account cannot delete sign_review_log');

SELECT throws_ok($$SELECT public.request_review('role-matrix-request')$$, '42501', NULL,
                 'non-team account cannot call request_review');
SELECT throws_ok(
    $$SELECT public.approve_sign('role-matrix-approve', now())$$,
    '42501', NULL, 'non-team account cannot call approve_sign'
);
SELECT throws_ok($$SELECT public.return_to_draft('role-matrix-return-maint')$$, '42501', NULL,
                 'non-team account cannot call return_to_draft');

SELECT tests.act_as_admin();
SELECT is((SELECT title FROM public.units WHERE id = 'role-matrix-unit'),
          'Untouched unit', 'non-team update/delete left units unchanged');
SELECT is((SELECT title FROM public.lessons WHERE id = 'role-matrix-lesson'),
          'Untouched lesson', 'non-team update/delete left lessons unchanged');
SELECT is((SELECT position FROM public.lesson_signs
           WHERE lesson_id = 'role-matrix-lesson' AND sign_slug = 'role-matrix-sign'),
          0, 'non-team update/delete left lesson_signs unchanged');
SELECT is((SELECT word FROM public.signs WHERE slug = 'role-matrix-sign'),
          'Untouched sign', 'non-team update/delete left signs unchanged');
SELECT is((SELECT count(*) FROM public.team
           WHERE user_id IN (
               'c2630000-0000-0000-0000-000000000001',
               'c2630000-0000-0000-0000-000000000002',
               'c2630000-0000-0000-0000-000000000004'
           )), 2::bigint,
          'non-team writes left team unchanged');
SELECT is((SELECT count(*) FROM public.sign_review_log
           WHERE sign_slug = 'role-matrix-approved'), 1::bigint,
          'non-team writes left sign_review_log unchanged');

-- Maintainer only.
SELECT tests.act_as('c2630000-0000-0000-0000-000000000001');

SELECT is((SELECT count(*) FROM public.units WHERE id = 'role-matrix-unit'), 1::bigint,
          'maintainer reads units');
SELECT is((SELECT count(*) FROM public.lessons WHERE id = 'role-matrix-lesson'), 1::bigint,
          'maintainer reads lessons');
SELECT is((SELECT count(*) FROM public.lesson_signs
           WHERE lesson_id = 'role-matrix-lesson'), 1::bigint,
          'maintainer reads lesson_signs');
SELECT is((SELECT count(*) FROM public.signs WHERE slug = 'role-matrix-approved'), 1::bigint,
          'maintainer reads public signs columns');
SELECT is((SELECT reviewer FROM public.signs WHERE slug = 'role-matrix-approved'),
          'Signer Fixture', 'maintainer reads the public reviewer name');
SELECT throws_ok($$SELECT * FROM public.signs$$, '42501', NULL,
                 'maintainer cannot read every signs column');
SELECT throws_ok($$SELECT reviewer_id FROM public.signs$$, '42501', NULL,
                 'maintainer cannot read reviewer_id');
SELECT is((SELECT count(*) FROM public.team), 1::bigint,
          'maintainer sees only their own team row');
SELECT is((SELECT count(*) FROM public.sign_review_log
           WHERE sign_slug = 'role-matrix-approved'), 1::bigint,
          'maintainer reads sign_review_log');

SELECT lives_ok(
    $$INSERT INTO public.units (id, title, position)
      VALUES ('role-write-unit', 'New unit', 9263020)$$,
    'maintainer inserts units'
);
SELECT lives_ok(
    $$INSERT INTO public.lessons (id, unit_id, title, position)
      VALUES ('role-write-lesson', 'role-matrix-unit', 'New lesson', 20)$$,
    'maintainer inserts lessons'
);
SELECT lives_ok(
    $$INSERT INTO public.signs (slug, word, steps)
      VALUES ('role-write-sign', 'New sign', ARRAY['One step'])$$,
    'maintainer inserts signs'
);
SELECT lives_ok(
    $$INSERT INTO public.lesson_signs (lesson_id, sign_slug, position)
      VALUES ('role-matrix-lesson', 'role-write-sign', 20)$$,
    'maintainer inserts lesson_signs'
);

SELECT lives_ok(
    $$UPDATE public.units SET title = 'Updated unit' WHERE id = 'role-write-unit'$$,
    'maintainer updates units'
);
SELECT is((SELECT title FROM public.units WHERE id = 'role-write-unit'),
          'Updated unit', 'maintainer unit update takes effect');
SELECT lives_ok(
    $$UPDATE public.lessons SET title = 'Updated lesson' WHERE id = 'role-write-lesson'$$,
    'maintainer updates lessons'
);
SELECT is((SELECT title FROM public.lessons WHERE id = 'role-write-lesson'),
          'Updated lesson', 'maintainer lesson update takes effect');
SELECT lives_ok(
    $$UPDATE public.signs SET word = 'Updated sign' WHERE slug = 'role-write-sign'$$,
    'maintainer updates signs');
SELECT is((SELECT word FROM public.signs WHERE slug = 'role-write-sign'),
          'Updated sign', 'maintainer sign update takes effect');
SELECT lives_ok(
    $$UPDATE public.lesson_signs SET position = 21
      WHERE lesson_id = 'role-matrix-lesson' AND sign_slug = 'role-write-sign'$$,
    'maintainer updates lesson_signs'
);
SELECT is((SELECT position FROM public.lesson_signs
           WHERE lesson_id = 'role-matrix-lesson' AND sign_slug = 'role-write-sign'),
          21, 'maintainer lesson_sign update takes effect');

SELECT throws_ok(
    $$UPDATE public.signs SET status = 'approved' WHERE slug = 'role-write-sign'$$,
    '42501', NULL, 'maintainer cannot update signs.status'
);
SELECT throws_ok(
    $$UPDATE public.signs SET reviewer = 'Fake' WHERE slug = 'role-write-sign'$$,
    '42501', NULL, 'maintainer cannot update signs.reviewer'
);
SELECT throws_ok(
    $$UPDATE public.signs SET reviewer_id = 'c2630000-0000-0000-0000-000000000002'
      WHERE slug = 'role-write-sign'$$,
    '42501', NULL, 'maintainer cannot update signs.reviewer_id'
);
SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word, status)
      VALUES ('role-write-status', 'x', 'draft')$$,
    '42501', NULL, 'maintainer cannot insert signs.status'
);
SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word, reviewer)
      VALUES ('role-write-reviewer', 'x', 'Fake')$$,
    '42501', NULL, 'maintainer cannot insert signs.reviewer'
);
SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word, reviewer_id)
      VALUES ('role-write-reviewer-id', 'x', 'c2630000-0000-0000-0000-000000000002')$$,
    '42501', NULL, 'maintainer cannot insert signs.reviewer_id'
);

SELECT throws_ok(
    $$INSERT INTO public.team (user_id, is_signer)
      VALUES ('c2630000-0000-0000-0000-000000000003', true)$$,
    '42501', NULL, 'maintainer cannot insert team'
);
SELECT throws_ok(
    $$UPDATE public.team SET is_signer = true
      WHERE user_id = 'c2630000-0000-0000-0000-000000000001'$$,
    '42501', NULL, 'maintainer cannot update team'
);
SELECT throws_ok($$DELETE FROM public.team$$, '42501', NULL,
                 'maintainer cannot delete team');
SELECT throws_ok(
    $$INSERT INTO public.sign_review_log
      (sign_slug, event, from_status, to_status)
      VALUES ('role-matrix-sign', 'review_requested', 'draft', 'in_review')$$,
    '42501', NULL, 'maintainer cannot insert sign_review_log directly'
);
SELECT throws_ok($$UPDATE public.sign_review_log SET note = 'Changed'$$, '42501', NULL,
                 'maintainer cannot update sign_review_log');
SELECT throws_ok($$DELETE FROM public.sign_review_log$$, '42501', NULL,
                 'maintainer cannot delete sign_review_log');

SELECT lives_ok($$DELETE FROM public.units WHERE id = 'role-write-unit'$$,
                'maintainer deletes units');
SELECT is((SELECT count(*) FROM public.units WHERE id = 'role-write-unit'), 0::bigint,
          'maintainer unit delete takes effect');
SELECT lives_ok($$DELETE FROM public.lessons WHERE id = 'role-write-lesson'$$,
                'maintainer deletes lessons');
SELECT is((SELECT count(*) FROM public.lessons WHERE id = 'role-write-lesson'), 0::bigint,
          'maintainer lesson delete takes effect');
SELECT lives_ok(
    $$DELETE FROM public.lesson_signs
      WHERE lesson_id = 'role-matrix-lesson' AND sign_slug = 'role-write-sign'$$,
    'maintainer deletes lesson_signs'
);
SELECT is((SELECT count(*) FROM public.lesson_signs
           WHERE lesson_id = 'role-matrix-lesson' AND sign_slug = 'role-write-sign'),
          0::bigint, 'maintainer lesson_sign delete takes effect');
SELECT lives_ok($$DELETE FROM public.signs WHERE slug = 'role-write-sign'$$,
                'maintainer deletes draft signs');
SELECT is((SELECT count(*) FROM public.signs WHERE slug = 'role-write-sign'), 0::bigint,
          'maintainer draft-sign delete takes effect');

SELECT lives_ok($$SELECT public.request_review('role-matrix-request')$$,
                'maintainer calls request_review');
SELECT is((SELECT status FROM public.signs WHERE slug = 'role-matrix-request'),
          'in_review', 'request_review changes draft to in_review');
SELECT throws_ok(
    $$SELECT public.approve_sign('role-matrix-approve', now())$$,
    '42501', NULL, 'maintainer cannot call approve_sign'
);
SELECT lives_ok($$SELECT public.return_to_draft('role-matrix-return-maint')$$,
                'maintainer calls return_to_draft');
SELECT is((SELECT status FROM public.signs WHERE slug = 'role-matrix-return-maint'),
          'draft', 'maintainer return_to_draft changes status');

SELECT tests.act_as_admin();

-- Signer only.
SELECT tests.act_as('c2630000-0000-0000-0000-000000000002');

SELECT is((SELECT count(*) FROM public.units WHERE id = 'role-matrix-unit'), 1::bigint,
          'signer reads units');
SELECT is((SELECT count(*) FROM public.lessons WHERE id = 'role-matrix-lesson'), 1::bigint,
          'signer reads lessons');
SELECT is((SELECT count(*) FROM public.lesson_signs
           WHERE lesson_id = 'role-matrix-lesson'), 1::bigint,
          'signer reads lesson_signs');
SELECT is((SELECT count(*) FROM public.signs WHERE slug = 'role-matrix-approved'), 1::bigint,
          'signer reads public signs columns');
SELECT is((SELECT reviewer FROM public.signs WHERE slug = 'role-matrix-approved'),
          'Signer Fixture', 'signer reads the public reviewer name');
SELECT throws_ok($$SELECT * FROM public.signs$$, '42501', NULL,
                 'signer cannot read every signs column');
SELECT throws_ok($$SELECT reviewer_id FROM public.signs$$, '42501', NULL,
                 'signer cannot read reviewer_id');
SELECT is((SELECT count(*) FROM public.team), 1::bigint,
          'signer sees only their own team row');
SELECT is((SELECT count(*) FROM public.sign_review_log
           WHERE sign_slug = 'role-matrix-approved'), 1::bigint,
          'signer reads sign_review_log');

SELECT throws_ok(
    $$INSERT INTO public.units (id, title, position)
      VALUES ('role-signer-unit', 'x', 9263030)$$,
    '42501', NULL, 'signer cannot insert units'
);
SELECT throws_ok(
    $$INSERT INTO public.lessons (id, unit_id, title, position)
      VALUES ('role-signer-lesson', 'role-matrix-unit', 'x', 30)$$,
    '42501', NULL, 'signer cannot insert lessons'
);
SELECT throws_ok(
    $$INSERT INTO public.lesson_signs (lesson_id, sign_slug, position)
      VALUES ('role-matrix-lesson', 'role-matrix-sign', 30)$$,
    '42501', NULL, 'signer cannot insert lesson_signs'
);
SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word)
      VALUES ('role-signer-sign', 'x')$$,
    '42501', NULL, 'signer cannot insert signs'
);
SELECT throws_ok(
    $$INSERT INTO public.team (user_id, is_signer)
      VALUES ('c2630000-0000-0000-0000-000000000003', true)$$,
    '42501', NULL, 'signer cannot insert team'
);
SELECT throws_ok(
    $$INSERT INTO public.sign_review_log
      (sign_slug, event, from_status, to_status)
      VALUES ('role-matrix-sign', 'review_requested', 'draft', 'in_review')$$,
    '42501', NULL, 'signer cannot insert sign_review_log'
);

SELECT is_empty(
    $$UPDATE public.units SET title = 'Changed' WHERE id = 'role-matrix-unit' RETURNING id$$,
    'signer update affects no units'
);
SELECT is_empty(
    $$UPDATE public.lessons SET title = 'Changed'
      WHERE id = 'role-matrix-lesson' RETURNING id$$,
    'signer update affects no lessons'
);
SELECT is_empty(
    $$UPDATE public.lesson_signs SET position = 1
      WHERE lesson_id = 'role-matrix-lesson' AND sign_slug = 'role-matrix-sign'
      RETURNING lesson_id$$,
    'signer update affects no lesson_signs'
);
SELECT is_empty(
    $$UPDATE public.signs SET word = 'Changed'
      WHERE slug = 'role-matrix-sign' RETURNING slug$$,
    'signer update affects no signs'
);
SELECT throws_ok($$UPDATE public.team SET is_signer = true$$, '42501', NULL,
                 'signer cannot update team');
SELECT throws_ok($$UPDATE public.sign_review_log SET note = 'Changed'$$, '42501', NULL,
                 'signer cannot update sign_review_log');

SELECT is_empty($$DELETE FROM public.units WHERE id = 'role-matrix-unit' RETURNING id$$,
                'signer delete affects no units');
SELECT is_empty($$DELETE FROM public.lessons WHERE id = 'role-matrix-lesson' RETURNING id$$,
                'signer delete affects no lessons');
SELECT is_empty(
    $$DELETE FROM public.lesson_signs
      WHERE lesson_id = 'role-matrix-lesson' AND sign_slug = 'role-matrix-sign'
      RETURNING lesson_id$$,
    'signer delete affects no lesson_signs'
);
SELECT is_empty($$DELETE FROM public.signs WHERE slug = 'role-matrix-sign' RETURNING slug$$,
                'signer delete affects no signs');
SELECT throws_ok($$DELETE FROM public.team$$, '42501', NULL,
                 'signer cannot delete team');
SELECT throws_ok($$DELETE FROM public.sign_review_log$$, '42501', NULL,
                 'signer cannot delete sign_review_log');

SELECT throws_ok(
    $$UPDATE public.signs SET status = 'approved' WHERE slug = 'role-matrix-sign'$$,
    '42501', NULL, 'signer cannot update signs.status'
);
SELECT throws_ok(
    $$UPDATE public.signs SET reviewer = 'Fake' WHERE slug = 'role-matrix-sign'$$,
    '42501', NULL, 'signer cannot update signs.reviewer'
);
SELECT throws_ok(
    $$UPDATE public.signs SET reviewer_id = 'c2630000-0000-0000-0000-000000000002'
      WHERE slug = 'role-matrix-sign'$$,
    '42501', NULL, 'signer cannot update signs.reviewer_id'
);
SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word, status)
      VALUES ('role-signer-status', 'x', 'draft')$$,
    '42501', NULL, 'signer cannot insert signs.status'
);
SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word, reviewer)
      VALUES ('role-signer-reviewer', 'x', 'Fake')$$,
    '42501', NULL, 'signer cannot insert signs.reviewer'
);
SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word, reviewer_id)
      VALUES ('role-signer-reviewer-id', 'x', 'c2630000-0000-0000-0000-000000000002')$$,
    '42501', NULL, 'signer cannot insert signs.reviewer_id'
);

SELECT lives_ok(
    $$SELECT public.approve_sign('role-matrix-approve', now())$$,
    'signer calls approve_sign'
);
SELECT is((SELECT status FROM public.signs WHERE slug = 'role-matrix-approve'),
          'approved', 'approve_sign changes in_review to approved');
SELECT lives_ok($$SELECT public.return_to_draft('role-matrix-return-signer')$$,
                'signer calls return_to_draft');
SELECT is((SELECT status FROM public.signs WHERE slug = 'role-matrix-return-signer'),
          'draft', 'signer return_to_draft changes status');
SELECT throws_ok($$SELECT public.request_review('role-matrix-request')$$, '42501', NULL,
                 'signer cannot call request_review');

SELECT tests.act_as_admin();
SELECT is((SELECT title FROM public.units WHERE id = 'role-matrix-unit'),
          'Untouched unit', 'signer update/delete left units unchanged');
SELECT is((SELECT title FROM public.lessons WHERE id = 'role-matrix-lesson'),
          'Untouched lesson', 'signer update/delete left lessons unchanged');
SELECT is((SELECT position FROM public.lesson_signs
           WHERE lesson_id = 'role-matrix-lesson' AND sign_slug = 'role-matrix-sign'),
          0, 'signer update/delete left lesson_signs unchanged');
SELECT is((SELECT word FROM public.signs WHERE slug = 'role-matrix-sign'),
          'Untouched sign', 'signer update/delete left signs unchanged');
SELECT is((SELECT count(*) FROM public.team
           WHERE user_id IN (
               'c2630000-0000-0000-0000-000000000001',
               'c2630000-0000-0000-0000-000000000002',
               'c2630000-0000-0000-0000-000000000004'
           )), 2::bigint,
          'signer writes left team unchanged');

-- Removed account: it had both team roles, but the same signed-in identity has no team row now.
SELECT tests.act_as('c2630000-0000-0000-0000-000000000004');

SELECT is((SELECT count(*) FROM public.units WHERE id = 'role-matrix-unit'), 1::bigint,
          'removed account reads units');
SELECT is((SELECT count(*) FROM public.lessons WHERE id = 'role-matrix-lesson'), 1::bigint,
          'removed account reads lessons');
SELECT is((SELECT count(*) FROM public.lesson_signs
           WHERE lesson_id = 'role-matrix-lesson'), 1::bigint,
          'removed account reads lesson_signs');
SELECT is((SELECT count(*) FROM public.signs WHERE slug = 'role-matrix-approved'), 1::bigint,
          'removed account reads public signs columns');
SELECT is((SELECT reviewer FROM public.signs WHERE slug = 'role-matrix-approved'),
          'Signer Fixture', 'removed account reads the public reviewer name');
SELECT throws_ok($$SELECT * FROM public.signs$$, '42501', NULL,
                 'removed account cannot read every signs column');
SELECT throws_ok($$SELECT reviewer_id FROM public.signs$$, '42501', NULL,
                 'removed account cannot read reviewer_id');
SELECT is((SELECT count(*) FROM public.team), 0::bigint,
          'removed account sees no team rows');
SELECT is((SELECT count(*) FROM public.sign_review_log), 0::bigint,
          'removed account sees no review-log rows');

SELECT throws_ok(
    $$INSERT INTO public.units (id, title, position)
      VALUES ('role-removed-unit', 'x', 9263040)$$,
    '42501', NULL, 'removed account cannot insert units'
);
SELECT throws_ok(
    $$INSERT INTO public.lessons (id, unit_id, title, position)
      VALUES ('role-removed-lesson', 'role-matrix-unit', 'x', 40)$$,
    '42501', NULL, 'removed account cannot insert lessons'
);
SELECT throws_ok(
    $$INSERT INTO public.lesson_signs (lesson_id, sign_slug, position)
      VALUES ('role-matrix-lesson', 'role-matrix-sign', 40)$$,
    '42501', NULL, 'removed account cannot insert lesson_signs'
);
SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word)
      VALUES ('role-removed-sign', 'x')$$,
    '42501', NULL, 'removed account cannot insert signs'
);
SELECT throws_ok(
    $$INSERT INTO public.team (user_id, is_signer)
      VALUES ('c2630000-0000-0000-0000-000000000004', true)$$,
    '42501', NULL, 'removed account cannot insert team'
);
SELECT throws_ok(
    $$INSERT INTO public.sign_review_log
      (sign_slug, event, from_status, to_status)
      VALUES ('role-matrix-sign', 'review_requested', 'draft', 'in_review')$$,
    '42501', NULL, 'removed account cannot insert sign_review_log'
);

SELECT is_empty(
    $$UPDATE public.units SET title = 'Changed' WHERE id = 'role-matrix-unit' RETURNING id$$,
    'removed account update affects no units'
);
SELECT is_empty(
    $$UPDATE public.lessons SET title = 'Changed'
      WHERE id = 'role-matrix-lesson' RETURNING id$$,
    'removed account update affects no lessons'
);
SELECT is_empty(
    $$UPDATE public.lesson_signs SET position = 1
      WHERE lesson_id = 'role-matrix-lesson' AND sign_slug = 'role-matrix-sign'
      RETURNING lesson_id$$,
    'removed account update affects no lesson_signs'
);
SELECT is_empty(
    $$UPDATE public.signs SET word = 'Changed'
      WHERE slug = 'role-matrix-sign' RETURNING slug$$,
    'removed account update affects no signs'
);
SELECT throws_ok($$UPDATE public.team SET is_signer = true$$, '42501', NULL,
                 'removed account cannot update team');
SELECT throws_ok($$UPDATE public.sign_review_log SET note = 'Changed'$$, '42501', NULL,
                 'removed account cannot update sign_review_log');

SELECT is_empty($$DELETE FROM public.units WHERE id = 'role-matrix-unit' RETURNING id$$,
                'removed account delete affects no units');
SELECT is_empty($$DELETE FROM public.lessons WHERE id = 'role-matrix-lesson' RETURNING id$$,
                'removed account delete affects no lessons');
SELECT is_empty(
    $$DELETE FROM public.lesson_signs
      WHERE lesson_id = 'role-matrix-lesson' AND sign_slug = 'role-matrix-sign'
      RETURNING lesson_id$$,
    'removed account delete affects no lesson_signs'
);
SELECT is_empty($$DELETE FROM public.signs WHERE slug = 'role-matrix-sign' RETURNING slug$$,
                'removed account delete affects no signs');
SELECT throws_ok($$DELETE FROM public.team$$, '42501', NULL,
                 'removed account cannot delete team');
SELECT throws_ok($$DELETE FROM public.sign_review_log$$, '42501', NULL,
                 'removed account cannot delete sign_review_log');

SELECT throws_ok(
    $$UPDATE public.signs SET status = 'approved' WHERE slug = 'role-matrix-sign'$$,
    '42501', NULL, 'removed account cannot update signs.status'
);
SELECT throws_ok(
    $$UPDATE public.signs SET reviewer = 'Fake' WHERE slug = 'role-matrix-sign'$$,
    '42501', NULL, 'removed account cannot update signs.reviewer'
);
SELECT throws_ok(
    $$UPDATE public.signs SET reviewer_id = 'c2630000-0000-0000-0000-000000000002'
      WHERE slug = 'role-matrix-sign'$$,
    '42501', NULL, 'removed account cannot update signs.reviewer_id'
);
SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word, status)
      VALUES ('role-removed-status', 'x', 'draft')$$,
    '42501', NULL, 'removed account cannot insert signs.status'
);
SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word, reviewer)
      VALUES ('role-removed-reviewer', 'x', 'Fake')$$,
    '42501', NULL, 'removed account cannot insert signs.reviewer'
);
SELECT throws_ok(
    $$INSERT INTO public.signs (slug, word, reviewer_id)
      VALUES ('role-removed-reviewer-id', 'x', 'c2630000-0000-0000-0000-000000000002')$$,
    '42501', NULL, 'removed account cannot insert signs.reviewer_id'
);

SELECT throws_ok($$SELECT public.request_review('role-matrix-request')$$, '42501', NULL,
                 'removed account cannot call request_review');
SELECT throws_ok(
    $$SELECT public.approve_sign('role-matrix-approve', now())$$,
    '42501', NULL, 'removed account cannot call approve_sign'
);
SELECT throws_ok($$SELECT public.return_to_draft('role-matrix-return-signer')$$, '42501', NULL,
                 'removed account cannot call return_to_draft');

SELECT tests.act_as_admin();
SELECT is((SELECT title FROM public.units WHERE id = 'role-matrix-unit'),
          'Untouched unit', 'removed account update/delete left units unchanged');
SELECT is((SELECT title FROM public.lessons WHERE id = 'role-matrix-lesson'),
          'Untouched lesson', 'removed account update/delete left lessons unchanged');
SELECT is((SELECT position FROM public.lesson_signs
           WHERE lesson_id = 'role-matrix-lesson' AND sign_slug = 'role-matrix-sign'),
          0, 'removed account update/delete left lesson_signs unchanged');
SELECT is((SELECT word FROM public.signs WHERE slug = 'role-matrix-sign'),
          'Untouched sign', 'removed account update/delete left signs unchanged');
SELECT is((SELECT count(*) FROM public.team
           WHERE user_id IN (
               'c2630000-0000-0000-0000-000000000001',
               'c2630000-0000-0000-0000-000000000002',
               'c2630000-0000-0000-0000-000000000004'
           )), 2::bigint,
          'removed account writes left team unchanged');

SELECT * FROM finish();

ROLLBACK;
