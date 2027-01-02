-- Fewer rights for the team (issue #261).

-- 1. Nobody deletes units, lessons or signs through the API. The maintainer area does not need it.
--    The owner of the project can delete in the SQL editor. A sign can still leave a lesson.
revoke delete on public.units, public.lessons, public.signs from authenticated;
drop policy "Maintainers can delete draft signs" on public.signs;

-- 2. The same for avatar files. A deleted clip cannot come back, and Storage deletes the row with its
--    own account, so the change log could not say who did it. Maintainers still replace a clip.
drop policy "Maintainers can delete avatar files" on storage.objects;

-- 3. The person who asked for a review cannot approve the same sign. The rest of the function is the
--    same as in the migration `review_functions`.
create or replace function public.approve_sign(p_slug public.slug, p_updated_at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_actor uuid := (select auth.uid());
    v_name text;
    v_status text;
    v_clip text;
    v_steps text[];
    v_updated timestamptz;
begin
    if not (select private.is_signer()) then
        raise exception 'Only signers can approve a sign.' using errcode = '42501';
    end if;

    select t.public_name into v_name from public.team as t where t.user_id = v_actor;

    -- The lock keeps a change of the clip from running at the same time as the approval.
    select s.status, s.clip_file, s.steps, s.updated_at into v_status, v_clip, v_steps, v_updated
    from public.signs as s where s.slug = p_slug for update;
    if not found then
        raise exception 'The sign "%" does not exist.', p_slug using errcode = 'P0002';
    end if;
    if v_status <> 'in_review' then
        raise exception 'Only a sign that is in review can be approved. The sign is %.', v_status;
    end if;
    -- The last request is the one of this review.
    if v_actor = (
        select l.actor_id from public.sign_review_log as l
        where l.sign_slug = p_slug and l.event = 'review_requested'
        order by l.id desc
        limit 1
    ) then
        raise exception 'You asked for this review. Another signer must approve the sign.';
    end if;
    -- The signer sends the `updated_at` of the content that they saw.
    if v_updated is distinct from p_updated_at then
        raise exception 'The sign changed after you opened it. Load it again and check it.';
    end if;
    if v_clip is null then
        raise exception 'The sign has no avatar clip.';
    end if;
    if cardinality(v_steps) < 1 then
        raise exception 'The sign has no steps of "How to sign it".';
    end if;

    update public.signs
    set status = 'approved', reviewer = v_name, reviewer_id = v_actor
    where slug = p_slug;
    insert into public.sign_review_log (sign_slug, actor_id, event, from_status, to_status)
    values (p_slug, v_actor, 'approved', 'in_review', 'approved');
end;
$$;
