# Content schema

This page describes how the Sanket course content is stored. Learn, Practice and the maintainer
area read the same data. The code is in `web/lib/content/`. A sample is in `web/content/sample.json`.

The exercises are not stored. The lesson engine makes them (8 for each lesson, see `design.md`).

## Shape

All content is one object with three lists:

```json
{ "units": [], "lessons": [], "signs": [] }
```

A unit lists lesson ids. A lesson lists sign slugs. The order of each list is the order that the
learner sees.

### Unit

| Field | Type | Meaning |
|---|---|---|
| `id` | slug | The unit id, for example `greetings`. |
| `title` | text | The title that the learner sees. |
| `lessons` | list of slugs | Lesson ids, at least 1. |

### Lesson

| Field | Type | Meaning |
|---|---|---|
| `id` | slug | The lesson id, for example `greetings-1`. |
| `title` | text | The title that the learner sees. |
| `signs` | list of slugs | Sign slugs, at least 1. |

### Sign

| Field | Type | Meaning |
|---|---|---|
| `slug` | slug | The sign id. It is also the name of the avatar clip (see `avatar-spec.md`). |
| `word` | text | The English word that the learner sees. |
| `includeClass` | text or `null` | The INCLUDE class, for example `48. Hello`. `null` if no class matches. |
| `practice` | true or false | False if Practice must not offer the sign. The default is true. |
| `steps` | list of text | "How to sign it", in short steps. It can be empty in a draft. |
| `clip` | `{ file, version }` or `null` | The avatar clip. `null` until the creator delivers it. |
| `regionalNote` | text or `null` | A note about regional variants. |
| `status` | `draft`, `in_review` or `approved` | The review status. |
| `reviewer` | text or `null` | The signer who approved the sign. |
| `updated` | date | The date of the last change, as `YYYY-MM-DD`. |

A slug has lowercase letters, digits and single hyphens, for example `thank-you`. It cannot start or
end with a hyphen. It cannot have two hyphens together. This is a little stricter than the rule in
`avatar-spec.md`.
Text fields cannot be empty or only spaces. A field that can be `null` is `null` when it has no text.
They cannot have control characters, line breaks or characters that change the text direction. These
can hide or turn around what a text says.

The longest texts, in characters:

| Text | Limit |
|---|---|
| A slug or an id | 60 |
| `title` | 80 |
| `word`, `includeClass`, `reviewer` | 60 |
| `steps` | 12 steps of 300 |
| `regionalNote` | 500 |

The numbers are in `TEXT_LIMITS` (`web/lib/content/schema.ts`). The database has the same limits. To
change one, change `TEXT_LIMITS`, add a migration, and point `web/lib/content/limits.test.ts` to it.

## Rules

`validateContent(input)` checks all rules. It returns a list of `{ path, message }`. It never
throws. A path looks like `lessons[0].signs[2]`. If the shape is wrong, it returns only the shape
errors, because the other rules need a valid shape.

- Slugs are unique. Lesson ids are unique. Unit ids are unique.
- Every lesson in a unit exists.
- Every sign in a lesson exists. A sign is in one lesson only once.
- An INCLUDE class exists in `web/lib/classes.json`.
- A sign that is `in_review` or `approved` has a clip.
- An `approved` sign has a reviewer and at least one step.

Two functions keep the review status honest:

- `changeClip(sign, clip, updated)` sets a new clip. If the version or the file changes, the sign
  goes back to `draft` and loses its reviewer. A signer has not seen the new clip.
- `reviewChip(sign)` gives the text of the review chip. It says "Reviewed by a signer" only for
  `approved`. Every other status gives "Not yet reviewed by a fluent signer".

`offeredInPractice(sign)` is true only if `practice` is on and the sign has an INCLUDE class.
`docs/web/curriculum.md` lists the signs that Practice does not offer.

## Example

```json
{
    "slug": "hello",
    "word": "Hello",
    "includeClass": "48. Hello",
    "practice": true,
    "steps": ["SAMPLE TEXT. A fluent signer must write the real steps."],
    "clip": { "file": "hello.glb", "version": 1 },
    "regionalNote": null,
    "status": "in_review",
    "reviewer": null,
    "updated": "2026-12-19"
}
```

The steps in the sample are not real instructions. Only a fluent signer can write them.

## Reading the course from Supabase

`web/lib/content/client.ts` (issue #205) reads the course with the publishable key.

- `fetchCourse()` reads `units`, `lessons`, `lesson_signs` and `signs`. It names the columns of
  `signs` (`SIGN_COLUMNS`), because `select=*` is refused. It builds the shape above: units and
  the lessons of a unit in the order of `position`, the signs of a lesson in the order of
  `lesson_signs.position`, `clip` as `{ file, version }` or `null`, and `updated` as the UTC day
  of `updated_at`. Then it runs `validateContent`. It returns `{ ok: true, value }` or
  `{ ok: false, error }` and never throws. A request that fails for a network error is tried
  again 3 times (after 1, 2 and 4 s).
- It reads each table in pages of 1000 rows, the most that Supabase sends in one response, in a
  fixed order, until a page is short. Without this, a table with more rows would come back cut
  short with no error, and lessons would quietly lose signs.
- It gives up after 10 s in all (`timeoutMs`), so a request that never answers cannot keep the
  page waiting for the bundled course.
- `loadCourse()` uses the bundled course when `fetchCourse()` fails for any reason: Supabase is
  not set up, a request fails, or the data is not valid. It returns `source` (`remote` or
  `bundled`), so the page can say which, and the error. An empty course (no units, as before
  the seed script of #207 has run) also uses the bundled course, with the error "The course in
  Supabase is empty." The bundled course is `web/content/course.json`, the course of #193.
- `clipUrl(slug, version)` gives
  `<project url>/storage/v1/object/public/avatar/clips/<slug>.glb?v=<version>`, the address of
  `supabase.md` (section 7). It is `null` when Supabase is not set up.
- It accepts only a publishable key (`sb_publishable_…`). It refuses secret keys and the old JWT
  keys, so the service role key can never be used, even by mistake.
