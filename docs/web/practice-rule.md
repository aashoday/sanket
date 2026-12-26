# The "I'm not sure" rule of Practice

Issue #192. Practice checks one chosen sign and shows one of three results: "Looks like",
"Does not look like" or "I'm not sure" (texts in `design.md`). This page says how the
model's scores become one result, and how the rule was chosen.

## The rule

For one recording, the model gives 262 scores (`web/lib/classes.json` order).

1. Turn the scores into probabilities with a softmax.
2. **Margin** = the highest probability minus the second highest.
3. If the margin is **below 0.50**: "I'm not sure".
4. Otherwise, if the top sign is the chosen sign: "Looks like".
5. Otherwise: "Does not look like".

The Python version is `decide` in `src/sanket/practice_rule.py`. The TypeScript port
is `decide` in `web/lib/practice/rule.ts`. It must give the same results on `web/lib/fixtures/practice-rule-golden.json`: 9 cases,
3 of each result, each with the rounded scores, the chosen sign and the expected result.
Cases within 0.0001 of the threshold are left out, so floating point cannot change them.

## How it was chosen

- Data: the **validation** split of full INCLUDE, 340 videos. The test split was not used.
- Frames: every 5th frame, a steady 5 fps, as Practice sends them (`frame-rate.md`).
- Model: `transformer-frame-step6`, seed 2, the ONNX file of `onnx.md`. Top-1 at 5 fps:
  0.926 (25 wrong videos).
- Rules compared: "probability" (the top probability) and "margin" (top minus second),
  thresholds 0.00 to 0.99 in steps of 0.01.
- Each video is tried with its true sign as the chosen sign (a right attempt) and with
  each of the 261 other signs (wrong attempts). Only one wrong attempt of a video can get
  "Looks like": the model's top sign, when it is wrong. So the limit counts videos: a
  video fails if a wrong chosen sign gets "Looks like".
- Among the rules within the limit, the one that gives "Looks like" to the most right
  attempts wins. On a tie, "probability" before "margin", then the higher threshold.

The limit was written on the issue before the run: at most **1%** of videos (3 of 340).
No rule met it. Even at 0.99, 6 or 7 videos still got a confident wrong "Looks like":
the model is more than 99% sure on some mistakes, and at 0.99 already about a third of
right attempts get "I'm not sure" (see the results below). The code owners then
chose a limit of **5%** (17 of 340 videos) on the issue, and a later issue for
look-alike signs (below).

## Results

From `scripts/calibrate_not_sure.py`. Wrong pairs: all 340 × 261 wrong attempts.

| Rule | Right: looks like | Right: not sure | Right: does not look like | Wrong sign gets looks like (videos) | Wrong pairs: looks like | Wrong pairs: not sure |
|---|---|---|---|---|---|---|
| **margin 0.50 (chosen)** | **90.9%** | **4.1%** | **5.0%** | **17 (5.0%)** | 0.02% | 4.1% |
| probability 0.77 (best probability rule) | 90.3% | 5.0% | 4.7% | 16 (4.7%) | 0.02% | 5.0% |
| margin 0.40 (fails) | 91.2% | 3.2% | 5.6% | 19 (5.6%) | 0.02% | 3.2% |
| margin 0.80 | 85.6% | 10.9% | 3.5% | 12 (3.5%) | 0.01% | 10.9% |
| probability 0.99 (closest to 1%) | 66.2% | 31.8% | 2.1% | 7 (2.1%) | 0.01% | 31.8% |
| no "not sure" (threshold 0) | 92.6% | 0.0% | 7.4% | 25 (7.4%) | 0.03% | 0.0% |

"Right: does not look like" and "Wrong sign gets looks like" are the same videos: a sure
wrong top sign is both.

The chosen rule is exactly at the limit (17 of 340). One more confident mistake on new
videos would pass it, so the 5% is a target, not a guarantee.

## Confident mistakes

11 of the 25 wrong videos have a top probability above 0.95. 10 of them give the same
wrong sign at the full frame rate, so they are not caused by the 5 fps cut. Most are
signs with close meanings, which may also look alike:

Card → Ring, Paint → Letter, Shoes → Family, Father → Parent, Dress → Clothing,
cold → hot, Orange → Yellow, Baby → Son, Yellow → Blue, Child → Mouse, Plane → King.

Several involve signs of `curriculum.md`: Father, Baby, Son, Family, Orange, Yellow and
Blue. No threshold can catch these. The follow-up is option C of #192: when the top sign and
the chosen sign are a known look-alike pair, say "I'm not sure". The pairs would come
from the training split, not validation.

## In the browser

Issue #212. The same rule, with the real checker of Practice (`web/lib/practice/checker.ts`):
Pose Landmarker lite and Hand Landmarker in the browser, then the ONNX model.

- Data: 63 **validation** videos of the course signs. 51 of them are of the 34 signs that
  Practice offered at the time of the run ("offered" in the table). The test split was not used.
- Frames: one every 200 ms, read from the video file. No camera was used.
- Each video is tried with its true sign as the chosen sign.

| Setting of the hand search | Videos | Looks like | Not sure | Does not look like |
|---|---|---|---|---|
| MediaPipe defaults (0.5) | all 63 | 46 | 10 | 7 |
| Hands searched again in every frame | all 63 | 44 | 12 | 7 |
| **Limits of 0.2 (chosen)** | all 63 | **48** | **8** | **7** |
| MediaPipe defaults (0.5) | 51 offered | 40 | 6 | 5 |
| Hands searched again in every frame | 51 offered | 38 | 11 | 2 |
| **Limits of 0.2 (chosen)** | 51 offered | **42** | **6** | **3** |

With the chosen setting, 3 of the 51 offered videos (6%) get a confident wrong result:
Sister → Brother twice, and Friend → Bank once. That is a little over the 5% target.
So Practice no longer offers Sister. For the 33 signs that are left, 1 of 49 videos (2%) gets a
confident wrong result, 42 get "Looks like" and 6 get "I'm not sure". The 2% is optimistic,
because Sister was taken out after seeing these same videos.

One check took 336 ms on average, on a Mac with the GPU.

The setting was chosen on the same few videos, so a difference of 1 or 2 videos can be
chance. These are videos of the dataset. A learner at home has another camera, room and
light, so real use can be worse.

To run it again, start the site with the model files (`web/README.md`) and open
`/spike/practice`. Give it videos named `<class>__<file name>`, for example
`48. Hello__MVI_0001.MOV`.

## Limits

- The rule was chosen on the same 340 videos it is reported on, and the limit was
  changed after seeing them, so the numbers are a little optimistic.
- Validation has 1 or 2 videos per class, and 18 of the 262 classes have none. 5% is
  about 17 videos, so one video moves a rate by 0.3 points.
- The frames are cut from the INCLUDE videos and the landmarks come from Python. Real
  Practice frames come from the browser camera (`frame-rate.md`, #191) and its landmark
  extractor. The check with that extractor is in "In the browser" below.
- Practice offers only the curriculum signs that pass (`curriculum.md`). The rule is
  chosen on all 262 classes, because the model always scores all of them.

## Run it again

    uv run python scripts/calibrate_not_sure.py

It reads the ONNX file and the validation landmarks under `data/include50/`, prints the
tables, writes all results to `data/include50/results/practice-rule.json` (not
committed) and writes the golden file. `--help` lists the options.
