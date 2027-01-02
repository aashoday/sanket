-- The change log (issue #261): who changed what in the course and its avatar files, and when.
--
-- Nobody can read or change it through the API, also not with the secret key. The owner of the
-- project reads it in the SQL editor (docs/web/supabase.md, section 16).

create table public.change_log (
    id bigint generated always as identity primary key,
    at timestamptz not null default now(),
    -- The account, or empty for a change without a sign-in (SQL editor, dashboard). It has no
    -- foreign key, so that it stays when the account is deleted.
    actor_id uuid,
    table_name text not null,
    -- The id of the row, or the name of the file.
    item text not null,
    action text not null
        constraint change_log_action_valid check (action in ('insert', 'update', 'delete')),
    -- An update has only the columns that changed.
    old_value jsonb,
    new_value jsonb
);

create index change_log_item_idx on public.change_log (item, id desc);

alter table public.change_log enable row level security;
revoke all on table public.change_log from public, anon, authenticated, service_role;
revoke all on sequence public.change_log_id_seq from public, anon, authenticated, service_role;

-- Runs after each change. It is `security definer`, because the API roles cannot write the log.
create function private.log_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_old jsonb;
    v_new jsonb;
    v_row jsonb;
    v_actor uuid := (select auth.uid());
    v_item text;
begin
    if tg_op <> 'INSERT' then v_old := to_jsonb(old); end if;
    if tg_op <> 'DELETE' then v_new := to_jsonb(new); end if;
    v_row := coalesce(v_new, v_old);

    if tg_table_schema = 'storage' then
        v_item := v_row ->> 'name';
        -- Storage writes the file row without the sign-in of the person, but it notes the owner. It
        -- does not say who deletes a file. Only the owner of the project can do that.
        if v_actor is null and v_new ->> 'owner_id' ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
            v_actor := (v_new ->> 'owner_id')::uuid;
        end if;
        v_old := jsonb_build_object('name', v_old -> 'name', 'metadata', v_old -> 'metadata');
        v_new := jsonb_build_object('name', v_new -> 'name', 'metadata', v_new -> 'metadata');
    elsif tg_table_name = 'lesson_signs' then
        v_item := (v_row ->> 'lesson_id') || '/' || (v_row ->> 'sign_slug');
    else
        v_item := coalesce(v_row ->> 'slug', v_row ->> 'id');
    end if;

    if tg_op = 'INSERT' then
        v_old := null;
    elsif tg_op = 'DELETE' then
        v_new := null;
    else
        -- `at` of the log says when, so `updated_at` is not a change.
        select jsonb_object_agg(key, v_old -> key), jsonb_object_agg(key, v_new -> key)
        into v_old, v_new
        from jsonb_object_keys(v_new) as key
        where key <> 'updated_at' and v_old -> key is distinct from v_new -> key;
        -- A file can be replaced with the same size and type, so a file is always logged.
        if v_new is null and tg_table_schema <> 'storage' then return null; end if;
    end if;

    insert into public.change_log (actor_id, table_name, item, action, old_value, new_value)
    values (v_actor, tg_table_name, v_item, lower(tg_op), v_old, v_new);
    return null;
end;
$$;

revoke all on function private.log_change() from public;

create trigger units_log_change
    after insert or update or delete on public.units
    for each row execute function private.log_change();
create trigger lessons_log_change
    after insert or update or delete on public.lessons
    for each row execute function private.log_change();
create trigger signs_log_change
    after insert or update or delete on public.signs
    for each row execute function private.log_change();
create trigger lesson_signs_log_change
    after insert or update or delete on public.lesson_signs
    for each row execute function private.log_change();

-- The avatar files. One trigger for each event, because a condition cannot use `old` on an insert.
create trigger avatar_files_log_insert
    after insert on storage.objects
    for each row when (new.bucket_id = 'avatar')
    execute function private.log_change();
create trigger avatar_files_log_update
    after update on storage.objects
    for each row when (new.bucket_id = 'avatar' or old.bucket_id = 'avatar')
    execute function private.log_change();
create trigger avatar_files_log_delete
    after delete on storage.objects
    for each row when (old.bucket_id = 'avatar')
    execute function private.log_change();
