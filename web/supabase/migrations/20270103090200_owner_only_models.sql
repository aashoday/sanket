-- Only the owner of the project replaces the 5 avatar models, in the dashboard (issue #261). A bad
-- model breaks every sign, and it changes very rarely. Maintainers still add, replace and delete
-- clips.

create or replace function private.is_avatar_path(object_name text)
returns boolean
language sql
immutable
set search_path = ''
as $$
    select object_name ~ '^clips/[a-z0-9]+(-[a-z0-9]+)*\.glb$'
$$;

-- The new name was checked already. Now the file that is there must be a clip too.
alter policy "Maintainers can replace avatar files"
    on storage.objects
    using (
        bucket_id = 'avatar'
        and (select private.is_maintainer())
        and private.is_avatar_path(name)
        and not private.is_locked_clip(name)
    );

alter policy "Maintainers can delete avatar files"
    on storage.objects
    using (
        bucket_id = 'avatar'
        and (select private.is_maintainer())
        and private.is_avatar_path(name)
        and not private.is_locked_clip(name)
    );
