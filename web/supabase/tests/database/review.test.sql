
-- Review workflow and audit log tests (issue #166).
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
-- Dedicated fixture users and sign slugs avoid collisions with seed data.

INSERT INTO auth.users (id, email) VALUES
    ('a0000000-0000-0000-0000-000000000001', 'maintainer@example.test'),
    ('a0000000-0000-0000-0000-000000000002', 'signer@example.test'),
    ('a0000000-0000-0000-0000-000000000003', 'both@example.test'),
    ('a0000000-0000-0000-0000-000000000004', 'plain@example.test');

INSERT INTO public.team (user_id, is_maintainer, is_signer, public_name) VALUES
    ('a0000000-0000-0000-0000-000000000001', true, false, 'Mia Maintainer'),
    ('a0000000-0000-0000-0000-000000000002', false, true, 'Sam Signer'),
    ('a0000000-0000-0000-0000-000000000003', true, true, 'A fluent signer');

INSERT INTO public.signs (slug, word, clip_file, clip_version, steps) VALUES
    ('test-review-hello', 'Hello', 'test-review-hello.glb', 1, ARRAY['Step one']);

INSERT INTO public.signs (slug, word) VALUES
    ('test-review-thank-you', 'Thank you');

-- Puts a sign back to approved as the owner.
-- Preserve its current clip version so the helper does not introduce
-- an artificial content change when restoring approval.

CREATE OR REPLACE FUNCTION tests.make_approved(p_slug text)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    PERFORM tests.act_as_admin();

    UPDATE public.signs
    SET clip_file = p_slug || '.glb',
        clip_version = COALESCE(
            (SELECT clip_version
             FROM public.signs
             WHERE slug = p_slug),
            1
        ),
        status = 'approved',
        reviewer = 'Sam Signer',
        reviewer_id = 'a0000000-0000-0000-0000-000000000002'
    WHERE slug = p_slug;
END;
$$;

-- 1. Asking for a review ------------------------------------------------------

SELECT tests.act_as('a0000000-0000-0000-0000-000000000002');

SELECT throws_ok(
    $$SELECT public.request_review('test-review-hello')$$,
    '42501', NULL,
    'a signer who is not a maintainer cannot ask for a review'
);

SELECT tests.act_as('a0000000-0000-0000-0000-000000000001');

SELECT throws_ok(
    $$SELECT public.request_review('test-review-thank-you')$$,
    'P0001',
    'The sign needs an avatar clip before a review.',
    'a review needs a clip'
);

SELECT throws_ok(
    $$SELECT public.request_review('test-review-missing')$$,
    'P0002',
    'The sign "test-review-missing" does not exist.',
    'a sign that does not exist is reported'
);

SELECT lives_ok(
    $$SELECT public.request_review('test-review-hello')$$,
    'a maintainer can ask for a review'
);

SELECT is(
    (SELECT status FROM public.signs WHERE slug = 'test-review-hello'),
    'in_review',
    'the sign is in review'
);

SELECT throws_ok(
    $$SELECT public.request_review('test-review-hello')$$,
    'P0001',
    'Only a draft can be sent for review. The sign is in_review.',
    'only a draft can be sent for review'
);

-- 2. Approving ----------------------------------------------------------------

SELECT throws_ok(
    $$SELECT public.approve_sign('test-review-hello', (SELECT updated_at FROM public.signs WHERE slug = 'test-review-hello'))$$,
    '42501', NULL,
    'a maintainer who is not a signer cannot approve'
);

SELECT tests.act_as('a0000000-0000-0000-0000-000000000004');

SELECT throws_ok(
    $$SELECT public.approve_sign('test-review-hello', (SELECT updated_at FROM public.signs WHERE slug = 'test-review-hello'))$$,
    '42501', NULL,
    'a person who is not on the team cannot approve'
);

SELECT tests.act_as('a0000000-0000-0000-0000-000000000002');

SELECT throws_ok(
    $$SELECT public.approve_sign('test-review-thank-you', (SELECT updated_at FROM public.signs WHERE slug = 'test-review-thank-you'))$$,
    'P0001',
    'Only a sign that is in review can be approved. The sign is draft.',
    'a draft cannot be approved'
);

SELECT throws_ok(
    $$UPDATE public.signs SET reviewer = 'Fake'
      WHERE slug = 'test-review-hello'$$,
    '42501', NULL,
    'a signer cannot write a reviewer name by hand'
);

SELECT throws_ok(
    $$SELECT public.approve_sign('test-review-hello', '2000-01-01')$$,
    'P0001',
    'The sign changed after you opened it. Load it again and check it.',
    'a signer cannot approve content that they did not see'
);

SELECT lives_ok(
    $$SELECT public.approve_sign('test-review-hello', (SELECT updated_at FROM public.signs WHERE slug = 'test-review-hello'))$$,
    'a signer can approve a sign that is in review'
);

SELECT tests.act_as_admin();

SELECT results_eq(
    $$SELECT status, reviewer, reviewer_id::text
      FROM public.signs
      WHERE slug = 'test-review-hello'$$,
    $$VALUES ('approved', 'Sam Signer', 'a0000000-0000-0000-0000-000000000002')$$,
    'the reviewer is the signed-in signer, with the public name from the team table'
);

SELECT results_eq(
    $$SELECT event, from_status, to_status
      FROM public.sign_review_log
      WHERE sign_slug = 'test-review-hello'
      ORDER BY id$$,
    $$VALUES
        ('review_requested', 'draft', 'in_review'),
        ('approved', 'in_review', 'approved')$$,
    'the log has both events'
);

-- 3. What the public sees, and who reads the log ------------------------------

SELECT tests.act_as_anon();

SELECT is(
    (SELECT reviewer FROM public.signs WHERE slug = 'test-review-hello'),
    'Sam Signer',
    'the public sees the public name of the reviewer'
);

SELECT throws_ok(
    $$SELECT reviewer_id FROM public.signs$$,
    '42501', NULL,
    'the public cannot see the account'
);

SELECT throws_ok(
    $$SELECT * FROM public.sign_review_log$$,
    '42501', NULL,
    'the public cannot read the log'
);

SELECT tests.act_as('a0000000-0000-0000-0000-000000000004');

SELECT is(
    (SELECT count(*) FROM public.sign_review_log
     WHERE sign_slug = 'test-review-hello'),
    0::bigint,
    'a person who is not on the team sees no log rows'
);

SELECT tests.act_as('a0000000-0000-0000-0000-000000000001');

SELECT is(
    (SELECT count(*) FROM public.sign_review_log
     WHERE sign_slug = 'test-review-hello'),
    2::bigint,
    'a maintainer can read the log'
);

SELECT throws_ok(
    $$UPDATE public.sign_review_log SET note = 'edited'$$,
    '42501', NULL,
    'nobody can change the log'
);

SELECT throws_ok(
    $$DELETE FROM public.sign_review_log$$,
    '42501', NULL,
    'nobody can delete from the log'
);

-- 4. A change of the content sends an approved sign back to draft ------------

SELECT tests.act_as('a0000000-0000-0000-0000-000000000001');

UPDATE public.signs
SET clip_version = 2
WHERE slug = 'test-review-hello';

SELECT tests.act_as_admin();

SELECT results_eq(
    $$SELECT status, reviewer, reviewer_id::text
      FROM public.signs
      WHERE slug = 'test-review-hello'$$,
    $$VALUES ('draft', NULL::text, NULL::text)$$,
    'a new clip version sends the sign back to draft and clears the reviewer'
);

SELECT is(
    (SELECT event FROM public.sign_review_log
     WHERE sign_slug = 'test-review-hello'
     ORDER BY id DESC LIMIT 1),
    'content_changed',
    'the reset is in the log'
);

-- Changes that do not touch what the signer saw keep the approval.

SELECT tests.make_approved('test-review-hello');

SELECT tests.act_as('a0000000-0000-0000-0000-000000000001');

-- Do not change clip_version here: it is part of the reviewed content.
-- The current clip version must remain unchanged.

UPDATE public.signs
SET practice = false
WHERE slug = 'test-review-hello';

UPDATE public.signs
SET include_class = '48. Hello'
WHERE slug = 'test-review-hello';

SELECT tests.act_as_admin();

SELECT is(
    (SELECT status FROM public.signs WHERE slug = 'test-review-hello'),
    'approved',
    'the same clip, the practice flag and the INCLUDE class keep the approval'
);

SELECT is(
    (SELECT count(*) FROM public.sign_review_log
     WHERE sign_slug = 'test-review-hello'
       AND event = 'content_changed'),
    1::bigint,
    'no log row for a change that keeps the approval'
);

-- Rewriting the same clip with the same version keeps the approval.

SELECT tests.make_approved('test-review-hello');

SELECT tests.act_as('a0000000-0000-0000-0000-000000000001');

UPDATE public.signs
SET clip_file = 'test-review-hello.glb',
    clip_version = 2
WHERE slug = 'test-review-hello';

SELECT tests.act_as_admin();

SELECT is(
    (SELECT status FROM public.signs WHERE slug = 'test-review-hello'),
    'approved',
    'the same clip file and version keep the approval'
);

-- Each of these changes sends the sign back to draft.

SELECT tests.make_approved('test-review-hello');
SELECT tests.act_as('a0000000-0000-0000-0000-000000000001');

UPDATE public.signs
SET steps = ARRAY['A different step']
WHERE slug = 'test-review-hello';

SELECT tests.act_as_admin();

SELECT is(
    (SELECT status FROM public.signs WHERE slug = 'test-review-hello'),
    'draft',
    'new steps send the sign back to draft'
);

SELECT tests.make_approved('test-review-hello');
SELECT tests.act_as('a0000000-0000-0000-0000-000000000001');

UPDATE public.signs
SET word = 'Hi'
WHERE slug = 'test-review-hello';

SELECT tests.act_as_admin();

SELECT is(
    (SELECT status FROM public.signs WHERE slug = 'test-review-hello'),
    'draft',
    'a new word sends the sign back to draft'
);

SELECT tests.make_approved('test-review-hello');
SELECT tests.act_as('a0000000-0000-0000-0000-000000000001');

UPDATE public.signs
SET regional_note = 'Used in the south'
WHERE slug = 'test-review-hello';

SELECT tests.act_as_admin();

SELECT is(
    (SELECT status FROM public.signs WHERE slug = 'test-review-hello'),
    'draft',
    'a new regional note sends the sign back to draft'
);

SELECT tests.make_approved('test-review-hello');
SELECT tests.act_as('a0000000-0000-0000-0000-000000000001');

UPDATE public.signs
SET clip_file = NULL,
    clip_version = NULL
WHERE slug = 'test-review-hello';

SELECT tests.act_as_admin();

SELECT is(
    (SELECT status FROM public.signs WHERE slug = 'test-review-hello'),
    'draft',
    'removing the clip sends the sign back to draft'
);

-- 5. Sending back to draft, and deleting -------------------------------------

SELECT tests.make_approved('test-review-hello');

SELECT tests.act_as('a0000000-0000-0000-0000-000000000004');

SELECT throws_ok(
    $$SELECT public.return_to_draft('test-review-hello')$$,
    '42501', NULL,
    'a person who is not on the team cannot send a sign back'
);

SELECT tests.act_as('a0000000-0000-0000-0000-000000000002');

SELECT lives_ok(
    $$SELECT public.return_to_draft('test-review-hello', '  Needs a closer look  ')$$,
    'a signer can send a sign back to draft'
);

SELECT tests.act_as_admin();

SELECT results_eq(
    $$SELECT event, note
      FROM public.sign_review_log
      WHERE sign_slug = 'test-review-hello'
      ORDER BY id DESC LIMIT 1$$,
    $$VALUES ('returned_to_draft', 'Needs a closer look')$$,
    'the log keeps the note, without the extra spaces'
);

SELECT tests.act_as('a0000000-0000-0000-0000-000000000001');

SELECT throws_ok(
    $$SELECT public.return_to_draft('test-review-hello')$$,
    'P0001',
    'The sign is already a draft.',
    'a draft cannot be sent back again'
);

SELECT throws_ok(
    $$DELETE FROM public.signs WHERE slug = 'test-review-thank-you'$$,
    '42501', NULL,
    'a maintainer cannot delete a sign'
);

SELECT tests.act_as_admin();

SELECT throws_ok(
    $$DELETE FROM public.signs WHERE slug = 'test-review-hello'$$,
    '23503', NULL,
    'a sign with a review history cannot be deleted, also not by the owner of the project'
);

-- 6. Nobody approves their own request ---------------------------------------

SELECT tests.act_as('a0000000-0000-0000-0000-000000000003');

SELECT public.request_review('test-review-hello');

SELECT throws_ok(
    $$SELECT public.approve_sign('test-review-hello', (SELECT updated_at FROM public.signs WHERE slug = 'test-review-hello'))$$,
    'P0001',
    'You asked for this review. Another signer must approve the sign.',
    'the person who asked for the review cannot approve the sign'
);

SELECT public.return_to_draft('test-review-hello');

SELECT tests.act_as('a0000000-0000-0000-0000-000000000001');

SELECT public.request_review('test-review-hello');

SELECT tests.act_as('a0000000-0000-0000-0000-000000000003');

SELECT lives_ok(
    $$SELECT public.approve_sign('test-review-hello', (SELECT updated_at FROM public.signs WHERE slug = 'test-review-hello'))$$,
    'only the last request counts: a person who asked before can approve now'
);

SELECT * FROM finish();

ROLLBACK;
