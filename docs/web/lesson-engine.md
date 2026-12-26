# Lesson engine

`web/lib/lesson/` runs one lesson (issue #189). It is plain TypeScript with no screens. The
exercise screens (#210) and the feedback and lesson-complete screens (#211) build on it. The
4 exercise types and the feedback text are in [design.md](design.md) ("Learn").

## The plan: `planLesson(lesson, signs, random)`

A lesson has 4 to 6 signs and always 8 exercises. The mix:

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
| `skip` | asking, only for Sign it yourself | the next exercise, with no feedback |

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
  screen can show the right answer and the chosen one.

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

"Skip: I have no camera now" is always there for Sign it yourself. A skip is not a wrong
answer: no feedback, the sign does not come back, and it is not a missed sign. It gives no XP.

## The result: `lessonResult(state)`

When the lesson is done, the result gives, for each of the 8 planned exercises, its type, its
signs and its outcome: `right` (at the first try), `wrong`, `unsure` or `skipped`. It also gives
how many were right at the first try, how many were unsure, how many were skipped, and the
missed signs in the lesson's order.
Extra questions are not in it.

The engine gives no XP and does not import `xp.ts` or the progress store. #211 turns the result
into XP (2 for each exercise right at the first try, 4 for the lesson) and updates the review
boxes.
