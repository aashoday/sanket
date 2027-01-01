-- Guards for every present and future object in the schema (issue #263).
-- Run with: supabase test db

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT * FROM no_plan();

SELECT is_empty(
    $$
    SELECT c.oid::regclass::text
    FROM pg_class AS c
    WHERE c.relnamespace = 'public'::regnamespace
      AND c.relkind IN ('r', 'p')
      AND NOT c.relrowsecurity
    $$,
    'every table in public has row level security'
);

-- Visitors may only read the course tables.
SELECT is_empty(
    $$
    SELECT c.oid::regclass::text, p.priv
    FROM pg_class AS c
    CROSS JOIN (VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'),
                       ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) AS p (priv)
    WHERE c.relnamespace = 'public'::regnamespace
      AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
      AND (
          has_table_privilege('anon', c.oid, p.priv)
          OR CASE WHEN p.priv IN ('SELECT', 'INSERT', 'UPDATE', 'REFERENCES')
                  THEN has_any_column_privilege('anon', c.oid, p.priv)
                  ELSE false END
      )
      AND NOT (p.priv = 'SELECT'
               AND c.relname IN ('units', 'lessons', 'lesson_signs', 'signs'))
    $$,
    'visitors have no access beyond reading the course'
);

SELECT ok(
    NOT has_column_privilege('anon', 'public.signs', 'reviewer_id', 'SELECT'),
    'visitors cannot read the reviewer account'
);

SELECT is_empty(
    $$
    SELECT c.oid::regclass::text
    FROM pg_class AS c
    WHERE c.relnamespace = 'public'::regnamespace
      AND CASE WHEN c.relkind = 'S'
               THEN has_sequence_privilege('anon', c.oid, 'USAGE, SELECT, UPDATE')
               ELSE false END
    $$,
    'visitors have no access to sequences'
);

SELECT is_empty(
    $$
    SELECT p.oid::regprocedure::text
    FROM pg_proc AS p
    WHERE p.pronamespace = 'public'::regnamespace
      AND has_function_privilege('anon', p.oid, 'EXECUTE')
    $$,
    'visitors can run no function in public'
);

SELECT is_empty(
    $$
    SELECT p.oid::regprocedure::text
    FROM pg_proc AS p
    WHERE p.pronamespace IN ('public'::regnamespace, 'private'::regnamespace)
      AND p.prosecdef
      AND NOT EXISTS (
          SELECT 1 FROM unnest(p.proconfig) AS setting
          WHERE setting LIKE 'search_path=%'
      )
    $$,
    'every security definer function has a fixed search_path'
);

SELECT is_empty(
    $$
    SELECT c.oid::regclass::text
    FROM pg_class AS c
    WHERE c.relnamespace = 'public'::regnamespace
      AND CASE WHEN c.relkind = 'S'
               THEN has_sequence_privilege('authenticated', c.oid, 'USAGE, SELECT, UPDATE')
               ELSE false END
    $$,
    'signed-in accounts have no access to sequences'
);

SELECT ok(
    NOT has_sequence_privilege(r, 'public.sign_review_log_id_seq', 'USAGE, SELECT, UPDATE'),
    r || ' has no access to the review log sequence'
)
FROM (VALUES ('anon'), ('authenticated')) AS t (r);

SELECT * FROM finish();

ROLLBACK;
