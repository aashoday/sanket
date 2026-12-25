-- Storage for the avatar (issue #166).
--
-- One public bucket. Anyone can download a file (a public bucket needs no policy for that).
-- Only maintainers can add, replace and delete files. The clip of a sign that is in review or
-- approved is locked: first send the sign back to draft (return_to_draft). File names follow a fixed pattern:
--   clips/<slug>.glb     one animation clip for each sign (about 100 KB)
--   model/<name>.glb     the avatar itself (up to 5 MB)
-- Limit: Storage checks these policies when it creates a signed upload URL, not when someone uses
-- it. So do not create signed upload URLs for clips (docs/web/supabase.md).
-- The web app adds `?v=<clip_version>` to a clip address, so a replaced clip is not stale in a cache.
-- Do not put avatar files in the Git repo before the licence is agreed (#148).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'avatar',
    'avatar',
    true,
    5242880, -- 5 MB, the limit for the avatar model in docs/web/avatar-spec.md
    array['model/gltf-binary', 'application/octet-stream']
)
on conflict (id) do update
    set public = excluded.public,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

-- The allowed names. A clip is named after its sign, with the same slug rule as in the database.
create function private.is_avatar_path(object_name text)
returns boolean
language sql
immutable
set search_path = ''
as $$
    select object_name ~ '^(clips/[a-z0-9]+(-[a-z0-9]+)*\.glb|model/[A-Za-z0-9._-]+\.glb)$'
$$;

revoke all on function private.is_avatar_path(text) from public;
grant execute on function private.is_avatar_path(text) to authenticated;

-- True when the file is the clip of a sign that is not a draft. Such a file must not change,
-- because the signer must see the same clip that the site shows.
create function private.is_locked_clip(object_name text)
returns boolean
language sql
stable
set search_path = ''
as $$
    select exists (
        select 1 from public.signs as s
        where s.status <> 'draft' and 'clips/' || s.clip_file = object_name
    )
$$;

revoke all on function private.is_locked_clip(text) from public;
grant execute on function private.is_locked_clip(text) to authenticated;

-- Maintainers can see the files of the bucket. An upload that replaces a file ("upsert") needs this.
create policy "Maintainers can list avatar files"
    on storage.objects for select to authenticated
    using (bucket_id = 'avatar' and (select private.is_maintainer()));

create policy "Maintainers can upload avatar files"
    on storage.objects for insert to authenticated
    with check (
        bucket_id = 'avatar'
        and (select private.is_maintainer())
        and (select private.is_avatar_path(name))
        and not private.is_locked_clip(name)
    );

create policy "Maintainers can replace avatar files"
    on storage.objects for update to authenticated
    using (
        bucket_id = 'avatar'
        and (select private.is_maintainer())
        and not private.is_locked_clip(name)
    )
    with check (
        bucket_id = 'avatar'
        and (select private.is_maintainer())
        and (select private.is_avatar_path(name))
        and not private.is_locked_clip(name)
    );

create policy "Maintainers can delete avatar files"
    on storage.objects for delete to authenticated
    using (
        bucket_id = 'avatar'
        and (select private.is_maintainer())
        and not private.is_locked_clip(name)
    );
