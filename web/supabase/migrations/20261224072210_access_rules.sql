-- Access rules (issue #166): who can read and who can write.
--
-- Everyone can read the course, also without an account, and also drafts. docs/web/design.md shows
-- every sign with a review chip, so drafts are not secret. What stays private: the account of the
-- reviewer (`reviewer_id`), the review log and the team list.
--
-- Maintainers write the content. Nobody writes `status`, `reviewer` or `reviewer_id` directly.
-- They change only in the review functions of the next migration.
--
-- Nobody can change `team` through the API. Add people with the SQL editor (docs/web/supabase.md).

-- Helpers. They run with the rights of their owner, so that they can read `team`, which the API
-- roles cannot read. They are in the `private` schema, so the API does not offer them as functions.
create function private.is_maintainer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select coalesce(
        (select t.is_maintainer from public.team as t where t.user_id = (select auth.uid())),
        false
    )
$$;

create function private.is_signer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select coalesce(
        (select t.is_signer from public.team as t where t.user_id = (select auth.uid())),
        false
    )
$$;

revoke all on function private.is_maintainer(), private.is_signer() from public;
grant execute on function private.is_maintainer(), private.is_signer() to authenticated;

-- Reading ---------------------------------------------------------------------------------------

grant select on public.units, public.lessons, public.lesson_signs to anon, authenticated;

-- The columns are listed on purpose. `reviewer_id` is not in the list, so no one can read it.
-- A query with `select=*` on `signs` fails. The web client must name its columns.
grant select (
    slug, word, include_class, practice, steps, clip_file, clip_version,
    regional_note, status, reviewer, updated_at
) on public.signs to anon, authenticated;

create policy "Anyone can read units"
    on public.units for select to anon, authenticated using (true);
create policy "Anyone can read lessons"
    on public.lessons for select to anon, authenticated using (true);
create policy "Anyone can read the signs of a lesson"
    on public.lesson_signs for select to anon, authenticated using (true);
create policy "Anyone can read signs"
    on public.signs for select to anon, authenticated using (true);

-- Writing: units, lessons and the signs of a lesson --------------------------------------------

grant insert, update, delete on public.units, public.lessons, public.lesson_signs to authenticated;

create policy "Maintainers can change units"
    on public.units for all to authenticated
    using ((select private.is_maintainer()))
    with check ((select private.is_maintainer()));

create policy "Maintainers can change lessons"
    on public.lessons for all to authenticated
    using ((select private.is_maintainer()))
    with check ((select private.is_maintainer()));

create policy "Maintainers can change the signs of a lesson"
    on public.lesson_signs for all to authenticated
    using ((select private.is_maintainer()))
    with check ((select private.is_maintainer()));

-- Writing: signs --------------------------------------------------------------------------------

-- The column lists are the protection. `status`, `reviewer`, `reviewer_id` and `updated_at` are not
-- in them, so a maintainer cannot approve a sign or name a reviewer through the API.
grant insert (slug, word, include_class, practice, steps, clip_file, clip_version, regional_note)
    on public.signs to authenticated;
grant update (word, include_class, practice, steps, clip_file, clip_version, regional_note)
    on public.signs to authenticated;
grant delete on public.signs to authenticated;

create policy "Maintainers can add signs"
    on public.signs for insert to authenticated
    with check ((select private.is_maintainer()));

create policy "Maintainers can change signs"
    on public.signs for update to authenticated
    using ((select private.is_maintainer()))
    with check ((select private.is_maintainer()));

-- Only a draft can be deleted. (A sign with a review log cannot be deleted at all.)
create policy "Maintainers can delete draft signs"
    on public.signs for delete to authenticated
    using ((select private.is_maintainer()) and status = 'draft');

-- Team and review log: read only, and only for the team --------------------------------------

grant select on public.team to authenticated;

-- A person can read only their own row. The app uses it to know the roles of the signed-in person.
create policy "People can read their own team row"
    on public.team for select to authenticated
    using (user_id = (select auth.uid()));

grant select on public.sign_review_log to authenticated;

create policy "The team can read the review log"
    on public.sign_review_log for select to authenticated
    using ((select private.is_maintainer()) or (select private.is_signer()));
