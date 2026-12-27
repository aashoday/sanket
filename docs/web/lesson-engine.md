# Lesson engine

`web/lib/lesson/` runs one lesson (issue #189). It is plain TypeScript with no screens. The
exercise screens (#210) and the feedback and lesson-complete screens (#211) build on it. The
4 exercise types and the feedback text are in [design.md](design.md) ("Learn").

## The plan: `planLesson(lesson, signs, random)`

A lesson has 4 to 6 signs and always 8 exercises. The lesson page checks the course data before it
runs a lesson: every sign must have a clip version (`clip` is set) and the address of the avatar
model must be set (`NEXT_PUBLIC_SUPABASE_URL`). If not, it says "This lesson is not ready yet" and
runs nothing, so nothing is scored. The written steps cannot stand in for a clip, because in "Which
sign is this?" they give the word away. This check does not load the files: a clip that is in the
data but does not load is handled on the screen (see "Skips").

The mix:

| Type | How many |
|---|---|
| 3 Match the pairs (3 pairs) | 1 |
| 4 Sign it yourself | 2, or fewer if fewer than 2 signs of the lesson are offered in Practice |
| 1 Which sign is this? and 2 Which clip shows the word? | the rest (5 to 7), taking turns, type 1 first |

The order is fixed, so every lesson feels the same:

| Place | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| 2 Practice signs or more | 1 | 2 | 1 | Match | 2 | Sign it | 1 | Sign it |
| 1 Practice sign | 1 | 2 | 1 | Match | 2 | Sign it | 1 | 2 |
| no Practice sign | 1 | 2 | 1 | Match | 2 | 1 | 2 | 1 |

Why: the learner first watches and reads (types 1 and 2), then matches, and copies the avatar
only after seeing the signs a few times. "Sign it yourself" is never first.

- **Every sign is in an exercise.** The choice exercises go through the signs in a random order,
  so each sign comes up once before any comes up twice. When there are more signs than choice
  exercises (6 signs and 5 choice exercises), the signs left over go into the match.
- **Options.** A choice exercise shows 4 options: the right sign and 3 other signs of the same
  lesson, in a random order. No option is there twice.
- **Sign it yourself** is only for signs where `offeredInPractice` is true: `practice` is true
  and the sign has an INCLUDE class. Of those, it takes a sign that is not in the exercise just
  before or just after, when there is one, so the learner does not get the same sign twice in a
  row. When the only Practice sign is next to it, it still uses that sign.
- **Randomness is an input.** `random` is a function like `Math.random`. `seededRandom(seed)`
  gives one that repeats: the same lesson and the same seed give the same plan.
- A lesson that is not 4 to 6 different signs, or that names a missing sign, throws a
  `RangeError`. That is a content error, which `validateContent` should catch first.

## Running it: `startLesson(plan)` and `stepLesson(state, event)`

`stepLesson` is pure: it returns a new state. The states are **asking**, **feedback** (right or
wrong) and **done**. The events:

| Event | When | What happens |
|---|---|---|
| `answer` | asking | feedback: right, wrong or unsure |
| `continue` | feedback | the next exercise, or done |
| `skip` | asking | the next exercise, with no feedback |

Any other event changes nothing and returns the same state.

- **Right and wrong.** Types 1 and 2: the chosen sign is the right one. Match: every pair is
  right. A match with wrong pairs misses only the signs of the wrong pairs. Sign it yourself:
  "Looks like" is right and "Does not look like" is wrong.
- **"I'm not sure" is not wrong.** design.md says "Sanket could not tell this time": it is a
  limit of the checker, not an error of the learner. It gives the outcome `unsure`. The sign is
  not missed and does not come back. It is not right at the first try either, so it gives no
  exercise XP.
- **Feedback** has a `result`: `right` ("Correct!"), `wrong` ("Not this time") or `unsure` (the
  grey "I'm not sure"). It also gives the missed signs and the answer as it was given, so the
  screen can show the right answer and the chosen one. `firstRight` has the signs that are right
  for the first time in this lesson: their feathers light.

## A missed sign comes back

The design says "You will see this sign again later in this lesson". So:

- A missed sign comes back as an extra question **after 2 other exercises**, or at the end if
  fewer are left. Not right away, so the learner has to remember it.
- The extra question is "Which sign is this?" for that sign, with its own options from the
  plan. A missed Sign it yourself comes back as Sign it yourself.
- A match with 2 wrong pairs brings back both signs, one after the other.
- A sign comes back **at most 2 times** in a lesson, so a lesson always ends: at most 8 + 2 × 6
  = 20 questions.
- An extra question never counts as "first time right", even when it is answered right.

## Skips

"Skip: I have no camera now" is always there for Sign it yourself. In the other types, Check waits
until every clip that the learner played has loaded. They offer "Skip this question" only when a
clip did not load: then there is no Check, because the learner could only guess. "Try again" on
the avatar loads the clip again, and then Check comes back. A skip is not a wrong answer: no
feedback, the sign does not come back, and it is not a missed sign. It gives no XP.

## The result: `lessonResult(state)`

When the lesson is done, the result gives, for each of the 8 planned exercises, its type, its
signs and its outcome: `right` (at the first try), `wrong`, `unsure` or `skipped`. It also gives
how many were right at the first try, how many were unsure, how many were skipped, and the
missed signs in the lesson's order. `right` has the signs that were right at least once.
Extra questions are not in `exercises`, but they count for `right`.

The engine gives no XP and does not import `xp.ts` or the progress store.

## The words of the feedback: `feedbackText(state, word, known)`

It gives the heading and the text of the feedback, and the sign whose feather lights. `known` has
the signs that the learner knew before the lesson. `FeedbackCard`
(`web/components/lesson/feedback-card.tsx`) shows them.

## Saving the lesson: `finishLesson(state, result, day)`

It is pure. It returns the new progress and what the lesson gave (XP, new signs, new badges):

- **XP:** 2 for each exercise right at the first try and 4 for the lesson, on the local day. A
  learner can repeat a lesson and gets the XP again.
- **Signs:** a sign that was right at least once is learned and goes up one review box, but not more
  than once a day (`docs/web/review-rules.md`). A sign that was missed goes back to box 1. A sign can
  be both: it is learned, and it comes up for review soon.
- **The lesson is done.** The first day stays when the learner repeats it.
- **Badges:** it gives the badges that the learner now has earned.

Call it once, inside `update` of `useProgress`, so that it gets the newest progress. Give the
same state to `LessonComplete` (`web/components/lesson/lesson-complete.tsx`). Then its numbers are
the saved numbers.

```tsx
let earned: LessonEarned | undefined;
update((state) => {
    const done = finishLesson(state, result, today);
    earned = done.earned;
    return done.state;
});
```
