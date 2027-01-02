# Supabase

Sanket keeps the course content and the avatar files in Supabase (issue #166). Learners read
without an account. Only people on the team can change anything.

## 1. The projects

- **Production:** one Supabase project (free plan, region Mumbai). Data API on. "Automatically
  expose new tables" is **off**, and "Enable RLS on new tables" is **on**. Every table and every
  function therefore needs an explicit grant in a migration.
- **Local:** the Supabase CLI runs a copy in Docker. Everything below works locally first.

## 2. Environment variables

`web/.env.example` has the names. The values go in `web/.env.local` (never committed).

| Name | Value | Secret? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | the project URL | no |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the publishable key (`sb_publishable_…`) | no |

The **secret key** and the **service role key** bypass every rule. Never put them in the repo, in
a workflow, in a name that starts with `NEXT_PUBLIC_`, or in browser code. Nothing in Sanket needs
them.

## 3. Local development

You need Docker and the Supabase CLI (version 3.8.0 is pinned in CI). The config is
`web/supabase/config.jsonc`. Run all CLI commands in `web/`.

```
supabase start -x studio,imgproxy,mailpit,logflare,vector,edge-runtime,realtime,postgres-meta
supabase status -o env      # URL and keys of the local stack (shared demo keys, not secrets)
supabase stop
```

Never run `supabase db reset --linked`: it would erase the production database.

## 4. The schema

| Table | Holds |
|---|---|
| `units` | units of the course (`id` is the slug, `position` is the order) |
| `lessons` | lessons. A lesson belongs to one unit |
| `signs` | signs: word, steps, clip, review status. `slug` never changes |
| `lesson_signs` | which signs are in a lesson, and in which order |
| `team` | people who can work on content (`is_maintainer`, `is_signer`, `public_name`) |
| `sign_review_log` | every review decision. Rows are only added |
| `change_log` | every change of the course and the avatar files (section 16) |

The columns follow `docs/web/content-schema.md`. The database repeats the rules of
`web/lib/content/rules.ts`, except that INCLUDE class names are checked only in the app
(`validateContent`, in the seed script and in the maintainer area).

## 5. Migrations

They are in `web/supabase/migrations/`, in this order:

1. `create_content_tables`: tables, constraints, row level security on, no grants.
2. `access_rules`: grants, policies and the helpers `private.is_maintainer()` and
   `private.is_signer()`.
3. `review_functions`: `request_review`, `approve_sign`, `return_to_draft`, and the trigger that
   sends a changed sign back to draft.
4. `avatar_storage`: the `avatar` bucket and its policies.
5. `revoke_review_log_sequence`: no access to the counter of the review log.
6. `text_limits`: the longest texts, the most steps, and the characters that are refused
   (`docs/web/content-schema.md`). If a row breaks a limit already, it stops and changes nothing.
7. `change_log`: who changed what, and when (section 16).
8. `fewer_rights`: nobody deletes units, lessons, signs or avatar files through the API, and nobody
   approves a sign after their own request.
9. `owner_only_models`: only the owner of the project replaces the avatar models.

Do not edit a migration that is merged. Add a new one.

To apply them to production (a maintainer does this by hand, after the PR is merged):

```
supabase link --project-ref <the project reference>
supabase db push --dry-run     # shows what would run
supabase db push
```

## 6. Who can do what

| | Anyone | Signed in, not on the team | Maintainer | Signer |
|---|---|---|---|---|
| Read units, lessons, signs (public columns) | yes | yes | yes | yes |
| Read the reviewer account, the team list, the log | no | no | log: yes | log: yes |
| Add or change units, lessons, signs | no | no | yes (content columns) | no |
| Delete units, lessons, signs | no | no | no | no |
| Ask for a review (`request_review`) | no | no | yes | no |
| Approve (`approve_sign`) | no | no | no | yes, but not after their own request |
| Send back to draft (`return_to_draft`) | no | no | yes | yes |
| Upload or replace clips | no | no | yes | no |
| Delete clips | no | no | no | no |
| Upload, replace or delete avatar models | no | no | no | no |
| Read the change log | no | no | no | no |

A person can be both a maintainer and a signer. If this person asks for a review, another signer must
approve the sign.

The owner of the project does the rest in the dashboard: delete units, lessons, signs and
files, replace the avatar models, and read the change log.

Rules that hold for everyone:

- Nobody writes `status`, `reviewer` or `reviewer_id` through the API. Only the three functions
  change them. The functions take the person from the sign-in (`auth.uid()`), never from the
  request, so a reviewer name cannot be faked.
- If the words, the steps, the regional note or the clip of a sign that is not a draft change, the
  sign goes back to draft, the reviewer is cleared, and the log gets a `content_changed` row. A
  signer must see the new content again. Changing `practice` or `include_class` does not do this.
- Drafts are public on purpose. The site shows every sign with a review chip.
- `reviewer` is the public name that the signer agreed to (`team.public_name`, default "A fluent
  signer"). The signer's account stays private.
- Select the columns by name. `select=*` on `signs` is refused, because `reviewer_id` is not
  readable. Example:
  `signs?select=slug,word,include_class,practice,steps,clip_file,clip_version,regional_note,status,reviewer,updated_at`

## 7. Avatar files

The `avatar` bucket is public: anyone can download a file by its address. The limit is 5 MB.

- Clips: `clips/<slug>.glb`. The database requires `clip_file` to be `<slug>.glb`.
- The 5 avatar models: `model/<name>.glb`. Only the owner of the project adds or replaces them, in
  the dashboard, because a bad model breaks every sign.
- Address of a clip: `<project url>/storage/v1/object/public/avatar/clips/<slug>.glb?v=<clip_version>`.
  The `?v=` makes a replaced clip fresh in every cache.
- Only maintainers can list the files, and add and replace clips. They cannot delete a file, because
  a deleted clip cannot come back.
- The clip of a sign that is `in_review` or `approved` is locked. Nobody can upload, replace,
  move or delete it through the API with a sign-in.
- The database does not check that an uploaded file exists.
- Do not commit avatar files to the repo. Their licence and their second copy are in
  `avatar-licence.md`.

To replace the clip of a sign:

1. If the sign is not a draft, call `return_to_draft('<slug>')`.
2. Upload the new file with a direct signed-in `upload()` with `upsert: true`, or with `update()`.
   For a REST request, send the header `x-upsert: true`. Without this, the upload fails because the
   file already exists. Do not use a signed upload URL (see section 13).
3. Set `clip_file` and `clip_version` on the sign. Raise `clip_version` for each new upload.
4. Call `request_review('<slug>')`.

## 8. Add a maintainer or a signer

Only someone with the SQL editor of the project can do this. The API cannot change `team`.

First, on the hosted project, check that "Allow new users to sign up" is off (Authentication
settings). `config.jsonc` sets only the local copy.

1. In the dashboard, create the user (Authentication, add user).
   Copy the user id (a UUID).
2. In the SQL editor, run **one** of these.

A maintainer:

```sql
insert into public.team (user_id, is_maintainer, is_signer, public_name)
values ('<user id>', true, false, 'A fluent signer');
```

A signer:

```sql
insert into public.team (user_id, is_maintainer, is_signer, public_name)
values ('<user id>', false, true, 'A fluent signer');
```

Give both roles (`true, true`) only when the person must have both. Use a real `public_name` only
with the written consent of the signer (see issue #194). To remove a role:

```sql
update public.team set is_signer = false where user_id = '<user id>';
```

An account that has approved signs cannot be deleted. The delete is refused on purpose.

## 9. How an approval works

1. A maintainer sets the steps and the clip, and calls `request_review('<slug>')`. The sign must
   have a clip and at least one step.
2. A signer calls `approve_sign('<slug>', '<updated_at>')`. `updated_at` is the value of the sign
   that the signer saw. Send the text exactly as the API returned it (a JavaScript `Date` loses
   precision). If the sign changed, the approval is refused. In one transaction the function locks the sign,
   checks the clip and the steps again, writes the reviewer from the sign-in, and adds the log row.
3. A signer or a maintainer can call `return_to_draft('<slug>', '<note>')`.

## 10. Keep the free project awake

`.github/workflows/supabase-keepalive.yml` reads one row of `units` with the publishable key every
day. A free project is paused after a time with little use, and a weekly request is not enough. Set
two secrets in the GitHub repository: `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. The job runs
from the default branch. Start it once by hand (Run workflow) after the merge. If it goes red, check
that the project is not paused and that the migrations are applied.

## 11. Rotate a key

If a key may have been seen by someone who should not have it:

1. Make a new publishable key in the dashboard (API keys) and delete the old one.
2. Change `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the host of the site and in
   `SUPABASE_PUBLISHABLE_KEY` in the GitHub secrets.
3. If the **secret** or **service role** key was exposed, rotate it at once. Then look at the
   `team` table and at the log for changes that nobody made.

## 12. Tests

Run in `web/`, with the local stack up:

```
supabase test db               # pgTAP tests in web/supabase/tests/database/
bash supabase/http-smoke.sh    # real HTTP requests; creates and removes local test users
```

- `access.test.sql`: table rules, and who can read and write each table.
- `review.test.sql`: the review functions, the reviewer, the reset on a change, the log.
- `roles.test.sql`: each role against the tables and review functions.
- `storage.test.sql` and `storage_roles.test.sql`: the bucket, its policies and the lock of reviewed clips.
- `schema_guard.test.sql`: fails on a table without row level security, on access opened to visitors or to sequences, and on a `security definer` function without a fixed `search_path`.
- `http-smoke.sh`: anonymous, non-team and maintainer requests, including wrong file types. It uses the local service key and stops if the API is not on localhost.

New tables are not exposed automatically (`auto_expose_new_tables = false`), so a migration must grant access explicitly.

The CI job `supabase` runs all of this on an empty database for every pull request. It is part of
the `ci-ok` gate.

To test on a fresh database: `supabase db reset` (local only).

## 13. Known limits

- The SQL editor can change `team` and the log. That is how the first maintainers are added.
- The two logs can only be changed by the project owner (SQL editor), not through the API.
- The change log has the name, the size and the type of a file, not the file. It cannot bring back an
  old clip.
- Maintainers can change any content, within the text limits. The review functions and the reset
  protect the review status, not the content. The change log shows each change.
- The clip lock does not cover signed upload URLs. Storage checks the policies when it creates the
  URL, not when someone uses it. A URL made for a draft still works after the sign enters review,
  until it expires. Do not create signed upload URLs for clips.
- The dashboard and the secret key ignore the clip lock. Do not replace a reviewed clip there.
- A date that goes back (a changed clock) does not matter here: the database uses its own clock.
- The learner app must name the columns it reads (see section 6).

## 14. Load the course (seed)

`web/scripts/seed-sql.mjs` checks `web/content/course.json` with `validateContent` and prints SQL.
It connects to nothing, so it needs no key. The owner of the project runs the SQL by hand. If the
file is not valid, the script prints the errors and no SQL, and its exit code is 1.

To run it, after the migrations of section 5 are applied:

1. In `web/`, run `node scripts/seed-sql.mjs > seed-course.sql`. Git ignores this file.
2. Open the SQL editor of the project, paste the whole file and run it.
3. The last result is a table of counts. For the first 40 signs on an empty database it is:

| units | lessons | lesson_signs | signs | drafts |
|---|---|---|---|---|
| 4 | 8 | 40 | 40 | 40 |

To see the signs of each lesson in order:

```sql
select l.unit_id, l.id, string_agg(ls.sign_slug, ', ' order by ls.position) as signs
from public.lessons as l
join public.lesson_signs as ls on ls.lesson_id = l.id
join public.units as u on u.id = l.unit_id
group by u.position, l.unit_id, l.id, l.position
order by u.position, l.position;
```

You can run it again at any time. It is one transaction: if one part fails, nothing changes.

- A new sign is a draft with no clip. A row that did not change is not touched.
- The titles, the order, the word, `practice` and `include_class` of the file replace the ones in
  the database. So change these in the file too, or the next run takes your change back.
- The steps and the regional note of the file replace the ones in the database only if the file has
  them. If they are empty in the file, the database keeps what the signer wrote.
- A change of the word, the steps or the note sends a sign that is not a draft back to draft
  (section 6).
- It never writes `status`, `reviewer`, `reviewer_id`, `clip_file` or `clip_version`.
- It does not delete units, lessons or signs that are not in the file. It removes a sign from a
  lesson when the file does not have it there.
- A unit or lesson that is not in the file stays on the site. If the file needs its position, it
  goes after the ones of the file.
- It stops and changes nothing if a unit would have no lessons, or a lesson no signs. The site
  cannot read such a course, and would show the bundled one. This happens when you move all the
  lessons of a unit and take the unit out of the file. If you really want to delete the unit, add
  this line to `seed-course.sql`, just before `do $check$`:

```sql
delete from public.units where id = '<unit id>';
```

Do not put this SQL in `web/supabase/seed.sql`. That file is the sample for local work and CI, and
the tests expect it.

## 15. Sign-in and sessions

Only maintainers and signers sign in, with email and password. Public sign-up is off (section 8).

- The session is kept in the browser only, in the normal storage of `supabase-js`. There are no
  cookies, and the server of the site never sees the session.
- The rules in the database are the real protection. A check in the page is only for comfort.
- The maintainer area has its own client, `web/lib/maintainer/client.ts`. The course client,
  `web/lib/content/client.ts`, stays without a session.
- Learner pages must not import the sign-in code. A test checks this
  (`web/lib/maintainer/boundary.test.ts`).

## 16. The change log

`change_log` has one row for each insert, update and delete of units, lessons, signs, the signs of a
lesson and the avatar files: who, when, and the old and the new value. An update has only the columns
that changed. Nobody can read or change the log through the API, also not with the secret key. The
owner of the project reads it in the SQL editor. The newest changes, with the email of the person:

    select l.at, u.email, l.table_name, l.item, l.action, l.old_value, l.new_value
    from public.change_log as l
    left join auth.users as u on u.id = l.actor_id
    order by l.id desc
    limit 50;

- `actor_id` is empty for a change in the SQL editor or the dashboard, for example the seed.
- `actor_id` without an email is an account that was deleted.
- The review steps are in `sign_review_log` too, with the note.

If an account was stolen: first delete its row in `team`, then look for its changes with
`where l.actor_id = '<user id>'`, and write the old values back.
