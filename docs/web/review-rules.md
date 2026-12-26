# Review rules

Sanket uses spaced review to help learners remember signs.

Each sign has a review box from 1 to 5. The box decides how many
days pass before the sign is due again.

## Review intervals

| Box | Days until next review |
| --- | ---------------------: |
| 1   |                      1 |
| 2   |                      2 |
| 3   |                      4 |
| 4   |                      7 |
| 5   |                     14 |

## Moving between boxes

- A correct answer moves the sign up by at most one box per day.
- A new sign starts in Box 1 and moves to Box 2 after its first correct answer.
- Further correct answers on the same day do not move the sign up again.
- A correct answer on a later day can move the sign up by one box.
- Box 5 is the highest box. A correct answer in Box 5 keeps it there.
- A wrong answer moves the sign back to Box 1, regardless of the day.
- A correct answer after a wrong answer on the same day keeps the sign in Box 1.

## When a sign is due

The next review day is calculated by adding the box interval
to the sign's lastSeen day.

A sign is due when its next review day is today or earlier.

Only signs that have been seen can be due.

When several signs are due, the most overdue sign comes first.
Signs with the same due date are sorted by slug.

The optional limit returns only the first requested number of signs.

## Updating progress

When an answer is applied:

- firstSeen stays unchanged for an existing sign.
- lastSeen becomes the answer day if it is later than or equal to the previous lastSeen day.
- If the answer day is earlier than the previous lastSeen day, lastSeen stays unchanged.
- correct increases by one only for a correct answer.
- The box changes according to the answer and the one-box-per-day rule.

A new sign gets firstSeen and lastSeen set to the answer day.

"I'm not sure" and skipping an exercise are not answers.
Do not call applyAnswer for these actions.

## XP

Reviewing a sign gives 1 XP. XP is handled by `awardXp`
using the `review` event. The review rules do not award XP themselves.

## Dates

All dates use the local calendar day in `YYYY-MM-DD` format.
Date calculations use the shared `addDays` function.
