# Curriculum for the v0.4.0 demo

Issue: #149. This list is the work list for the avatar creator (issue A6).

Status: draft. The validation results are in. The signer review is pending.

## Plan

- 4 units, 8 lessons, 40 signs.
- Every sign is one of the 262 INCLUDE classes, so Practice can check it.
- Each lesson has 4 to 6 signs. Unit 1, lesson 2 has 4 signs.
- Signs come from the categories Greetings, People, Colours and Days_and_Time.
- No sign comes from the 18 classes that have no validation video.
- The `Slug` column is the name of the avatar clip file for each sign (see `docs/web/avatar-spec.md`). Do not change a slug after the creator starts work.

| Unit | Name | Lesson 1 | Lesson 2 |
|---|---|---|---|
| 1 | Greetings | Hello, How are you, Alright, Thank you, Pleased | Good morning, Good afternoon, Good evening, Good night |
| 2 | Family | Mother, Father, Brother, Sister, Baby | Son, Daughter, Grandfather, Grandmother, Friend, Family |
| 3 | Colours | Red, Green, Blue, Yellow, Black | White, Brown, Pink, Orange, Grey |
| 4 | Days | Monday, Tuesday, Wednesday, Thursday, Friday | Saturday, Sunday, Today, Tomorrow, Yesterday |

## How we choose Practice signs

- We use the validation split only. We do not use the test split.
- The model is `transformer-frame-step6`, seed 2 (SHA-256 `2109ffc6…48e7`, epoch 195). This is the model that Practice uses.
- Its validation top-1 on all 340 videos is 0.959.
- Each class has only 1 or 2 validation videos. So a score is a count, for example 1/2.
- A sign with a miss is weak. Weak signs stay in Learn. They are not offered in Practice.
- A full score is weak evidence. 20 of the 34 passing signs have only 1 validation video.
- Weak signs: Baby (0/2), Mother, Father, Brother, Yellow and Orange (1/2 each).
- Sister passes here (2/2), but it is weak in the browser: the real checker of Practice said
  Brother for both of its validation videos ([practice-rule.md](practice-rule.md), "In the
  browser"). So Practice does not offer it. It leaves 33 signs.
- The result file is not in the repository. Data files are not committed.

## Regional variants

- ISL has regional variants.
- The INCLUDE videos come from one school in Chennai.
- Colour signs and day signs often differ by region.
- A fluent signer must review every sign before the site says "Reviewed by a signer".

## Signs

| # | English word | Slug | INCLUDE class | Category | Unit | Lesson | Val (seed 2) | Practice | Review note |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Hello | hello | 48. Hello | Greetings | 1 | 1 | 2/2 | yes | Needs fluent signer |
| 2 | How are you | how-are-you | 49. How are you | Greetings | 1 | 1 | 2/2 | yes | Needs fluent signer |
| 3 | Alright | alright | 50. Alright | Greetings | 1 | 1 | 2/2 | yes | Needs fluent signer |
| 4 | Thank you | thank-you | 55. Thank you | Greetings | 1 | 1 | 2/2 | yes | Needs fluent signer |
| 5 | Pleased | pleased | 56. Pleased | Greetings | 1 | 1 | 2/2 | yes | Needs fluent signer |
| 6 | Good morning | good-morning | 51. Good Morning | Greetings | 1 | 2 | 2/2 | yes | Needs fluent signer |
| 7 | Good afternoon | good-afternoon | 52. Good afternoon | Greetings | 1 | 2 | 2/2 | yes | Needs fluent signer |
| 8 | Good evening | good-evening | 53. Good evening | Greetings | 1 | 2 | 1/1 | yes | Needs fluent signer |
| 9 | Good night | good-night | 54. Good night | Greetings | 1 | 2 | 2/2 | yes | Needs fluent signer |
| 10 | Mother | mother | 60. Mother | People | 2 | 1 | 1/2 | no (weak) | Needs fluent signer |
| 11 | Father | father | 61. Father | People | 2 | 1 | 1/2 | no (weak) | Needs fluent signer |
| 12 | Brother | brother | 66. Brother | People | 2 | 1 | 1/2 | no (weak) | Needs fluent signer |
| 13 | Sister | sister | 67. Sister | People | 2 | 1 | 2/2 | no (weak in the browser) | Needs fluent signer |
| 14 | Baby | baby | 63. Baby | People | 2 | 1 | 0/2 | no (weak) | Needs fluent signer |
| 15 | Son | son | 58. Son | People | 2 | 2 | 1/1 | yes | Needs fluent signer |
| 16 | Daughter | daughter | 59. Daughter | People | 2 | 2 | 2/2 | yes | Needs fluent signer |
| 17 | Grandfather | grandfather | 69. Grandfather | People | 2 | 2 | 1/1 | yes | Needs fluent signer |
| 18 | Grandmother | grandmother | 70. Grandmother | People | 2 | 2 | 1/1 | yes | Needs fluent signer |
| 19 | Friend | friend | 81. Friend | People | 2 | 2 | 2/2 | yes | Needs fluent signer |
| 20 | Family | family | 68. Family | People | 2 | 2 | 1/1 | yes | Needs fluent signer |
| 21 | Red | red | 47. Red | Colours | 3 | 1 | 1/1 | yes | Needs fluent signer |
| 22 | Green | green | 48. Green | Colours | 3 | 1 | 2/2 | yes | Needs fluent signer |
| 23 | Blue | blue | 49. Blue | Colours | 3 | 1 | 2/2 | yes | Needs fluent signer |
| 24 | Yellow | yellow | 50. Yellow | Colours | 3 | 1 | 1/2 | no (weak) | Needs fluent signer |
| 25 | Black | black | 54. Black | Colours | 3 | 1 | 2/2 | yes | Needs fluent signer |
| 26 | White | white | 55. White | Colours | 3 | 2 | 1/1 | yes | Needs fluent signer |
| 27 | Brown | brown | 51. Brown | Colours | 3 | 2 | 2/2 | yes | Needs fluent signer |
| 28 | Pink | pink | 52. Pink | Colours | 3 | 2 | 2/2 | yes | Needs fluent signer |
| 29 | Orange | orange | 53. Orange | Colours | 3 | 2 | 1/2 | no (weak) | Needs fluent signer |
| 30 | Grey | grey | 56. Grey | Colours | 3 | 2 | 2/2 | yes | Needs fluent signer |
| 31 | Monday | monday | 67. Monday | Days_and_Time | 4 | 1 | 1/1 | yes | Needs fluent signer |
| 32 | Tuesday | tuesday | 68. Tuesday | Days_and_Time | 4 | 1 | 1/1 | yes | Needs fluent signer |
| 33 | Wednesday | wednesday | 69. Wednesday | Days_and_Time | 4 | 1 | 1/1 | yes | Needs fluent signer |
| 34 | Thursday | thursday | 70. Thursday | Days_and_Time | 4 | 1 | 1/1 | yes | Needs fluent signer |
| 35 | Friday | friday | 71. Friday | Days_and_Time | 4 | 1 | 1/1 | yes | Needs fluent signer |
| 36 | Saturday | saturday | 72. Saturday | Days_and_Time | 4 | 2 | 1/1 | yes | Needs fluent signer |
| 37 | Sunday | sunday | 66. Sunday | Days_and_Time | 4 | 2 | 1/1 | yes | Needs fluent signer |
| 38 | Today | today | 73. Today | Days_and_Time | 4 | 2 | 1/1 | yes | Needs fluent signer |
| 39 | Tomorrow | tomorrow | 74. Tomorrow | Days_and_Time | 4 | 2 | 1/1 | yes | Needs fluent signer |
| 40 | Yesterday | yesterday | 75. Yesterday | Days_and_Time | 4 | 2 | 1/1 | yes | Needs fluent signer |
