-- Review functions and triggers (issue #166).
--
-- A sign has the status draft, in_review or approved. No one changes `status`, `reviewer` or
-- `reviewer_id` with a normal update (the grants of the last migration do not allow it). They
-- change only in the three functions below and in one trigger. The functions take the person from
-- the sign-in (auth.uid()), never from the request. So a reviewer name cannot be faked.

-- 1. The log has one more event. A change of the words, the steps, the note or the clip of a sign
--    that is not a draft sends it back to draft, because the signer has not seen the new content.
alter table public.sign_review_log drop constraint sign_review_log_event_valid;
alter table public.sign_review_log add constraint sign_review_log_event_valid
    check (event in ('review_requested', 'approved', 'returned_to_draft', 'content_changed'));

-- 2. The trigger. It runs before every update of a sign.
--    It is `security definer`, because it writes the log, and the API roles cannot.
create function private.signs_before_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if new is distinct from old then
        new.updated_at := now();
    end if;

    if (
        new.word is distinct from old.word
        or new.steps is distinct from old.steps
        or new.regional_note is distinct from old.regional_note
        or new.clip_file is distinct from old.clip_file
        or new.clip_version is distinct from old.clip_version
    ) and old.status <> 'draft' then
        new.status := 'draft';
        new.reviewer := null;
        new.reviewer_id := null;
        insert into public.sign_review_log (sign_slug, actor_id, event, from_status, to_status)
        values (old.slug, (select auth.uid()), 'content_changed', old.status, 'draft');
    end if;

    return new;
end;
$$;

revoke all on function private.signs_before_update() from public;

create trigger signs_before_update
    before update on public.signs
    for each row execute function private.signs_before_update();

-- 3. A maintainer asks for a review: draft -> in_review.
create function public.request_review(p_slug public.slug)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_status text;
    v_clip text;
    v_steps text[];
begin
    if not (select private.is_maintainer()) then
        raise exception 'Only maintainers can ask for a review.' using errcode = '42501';
    end if;

    select s.status, s.clip_file, s.steps into v_status, v_clip, v_steps
    from public.signs as s where s.slug = p_slug for update;
    if not found then
        raise exception 'The sign "%" does not exist.', p_slug using errcode = 'P0002';
    end if;
    if v_status <> 'draft' then
        raise exception 'Only a draft can be sent for review. The sign is %.', v_status;
    end if;
    if v_clip is null then
        raise exception 'The sign needs an avatar clip before a review.';
    end if;
    if cardinality(v_steps) < 1 then
        raise exception 'The sign needs the steps of "How to sign it" before a review.';
    end if;

    update public.signs set status = 'in_review' where slug = p_slug;
    insert into public.sign_review_log (sign_slug, actor_id, event, from_status, to_status)
    values (p_slug, (select auth.uid()), 'review_requested', 'draft', 'in_review');
end;
$$;

-- 4. A signer approves a sign: in_review -> approved. The reviewer is the signed-in person.
create function public.approve_sign(p_slug public.slug, p_updated_at timestamptz)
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

-- 5. A signer or a maintainer sends a sign back to draft. A note is optional.
create function public.return_to_draft(p_slug public.slug, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_status text;
begin
    if not ((select private.is_maintainer()) or (select private.is_signer())) then
        raise exception 'Only maintainers and signers can send a sign back to draft.'
            using errcode = '42501';
    end if;

    select s.status into v_status from public.signs as s where s.slug = p_slug for update;
    if not found then
        raise exception 'The sign "%" does not exist.', p_slug using errcode = 'P0002';
    end if;
    if v_status = 'draft' then
        raise exception 'The sign is already a draft.';
    end if;

    update public.signs
    set status = 'draft', reviewer = null, reviewer_id = null
    where slug = p_slug;
    insert into public.sign_review_log (sign_slug, actor_id, event, from_status, to_status, note)
    values (p_slug, (select auth.uid()), 'returned_to_draft', v_status, 'draft',
            case when not private.is_blank(p_note) then btrim(p_note, E' \t\r\n') end);
end;
$$;

-- 6. Who can call the functions. Postgres gives `execute` to everyone by default, so we take it away
--    first, and then we give it to signed-in people. The functions check the role themselves.
revoke all on function public.request_review(public.slug) from public, anon, authenticated;
revoke all on function public.approve_sign(public.slug, timestamptz) from public, anon, authenticated;
revoke all on function public.return_to_draft(public.slug, text) from public, anon, authenticated;

grant execute on function public.request_review(public.slug) to authenticated;
grant execute on function public.approve_sign(public.slug, timestamptz) to authenticated;
grant execute on function public.return_to_draft(public.slug, text) to authenticated;
