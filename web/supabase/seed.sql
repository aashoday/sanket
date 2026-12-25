-- Sample content for the local stack and for CI (supabase start, supabase db reset).
-- `supabase db push` does not send this file to production.
-- supabase/http-smoke.sh checks these exact values.
insert into public.units (id, title, position)
values ('sample-unit', 'Sample unit', 800000);

insert into public.lessons (id, unit_id, title, position)
values ('sample-lesson', 'sample-unit', 'Sample lesson', 0);

insert into public.signs (slug, word, steps)
values ('sample-hello', 'Hello', array['Sample step']);

insert into public.lesson_signs (lesson_id, sign_slug, position)
values ('sample-lesson', 'sample-hello', 0);
