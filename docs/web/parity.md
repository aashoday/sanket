# Browser landmarks against Python landmarks

Issue #160. The model was trained on landmarks from Python MediaPipe. The website finds
landmarks with MediaPipe in JavaScript. This page checks that the model gives the same
signs on both.

## Method

- Videos: the first 50 videos of the **validation** split of full INCLUDE, the same 50
  as the ONNX check. All 50 are adjectives. The test split was not used.
- Browser landmarks: the batch mode of `/spike/landmarks`, in Chrome on a MacBook Air
  (M1), CPU delegate, frame rate 25. One JSON file per video.
- Python landmarks: the `.npz` files from `scripts/extract_include50.py`, made from
  every frame of each video.
- Both use the same `holistic_landmarker.task` (SHA-256 `e2dab611...`).
- Model: `transformer-frame-step6-seed2.onnx` (#169), run with ONNX Runtime on the CPU.
  Both sets of landmarks are normalised the same way before scoring.

Videos and JSON files are not committed. To run it again, start from an empty
`data/include50/parity-browser/` and an empty Downloads folder, so that no old file is
read. The page only asks Chrome to download each file, so check that exactly 50 JSON
files arrived and move them to that folder, then:

    uv run python scripts/compare_browser_landmarks.py --browser data/include50/parity-browser

## Results

| | Python landmarks | Browser landmarks |
|---|---|---|
| Top-1 accuracy | 98.0% | 98.0% |
| Left hand found | 81.5% | 80.9% |
| Right hand found | 73.0% | 72.5% |
| Mean frames | 59.1 | 59.1 |
| Not usable (no shoulders) | 0 | 0 |

**Top-1 agreement: 100% (50 of 50 videos).** The model picks the same sign on both
landmarks for every video. The one wrong video is wrong on both: MVI_5139, "cold",
read as "hot".

The videos where the browser changes the probability of the right sign the most. A
positive drop means the browser gives the right sign a lower probability than Python;
a negative drop, a higher one.

| Video | Sign | Top-1 (both) | Drop in p(sign) |
|---|---|---|---|
| MVI_5301 | warm | warm | +0.21 |
| MVI_9622 | flat | flat | +0.12 |
| MVI_9228 | wide | wide | +0.04 |
| MVI_9823 | dead | dead | -0.03 |
| MVI_5150 | new | new | -0.01 |
| MVI_9719 | sad | sad | +0.01 |
| MVI_9850 | Deaf | Deaf | -0.01 |

In the other 43 videos, the probability changes by less than 0.005.

## Decision

Rule (from the issue): go if browser top-1 accuracy is at most 10 points below Python
top-1 accuracy on these 50 videos.

**Go.** Both reach 98.0%, so the difference is 0 points. The browser finds hands almost
as often as Python (less than 1 point lower), and it reads the same number of frames.

## Limits

- 50 videos is a small sample: each video is 2 points. A small gap would not show here,
  but a large one would.
- All 50 are adjectives, an easier set than the whole validation split (95.9% for this
  model). The check compares the two kinds of landmarks, not the model.
- The browser read video files frame by frame at 25 fps. A live camera gives fewer and
  uneven frames; that is covered by `frame-rate.md` and #169, not here.
- Only the laptop, Chrome and the CPU delegate were checked. The GPU delegate and phones
  were not.

# The faster extractor: Pose lite + Hand on the GPU

Issue #190. The spike #183 (`landmarks-fast.md`) found that Pose Landmarker (lite) + Hand
Landmarker on the GPU delegate is 2 to 3 times faster than Holistic in the browser. The
check above used Holistic. This part checks that the faster extractor gives the same signs.

## Method

- Videos: all 63 **validation** videos of the 40 signs of `curriculum.md` (1 or 2 per
  sign). The test split was not used.
- Frame rate: 5 fps, the rate of the camera capture (`frame-rate.md`). The batch mode of
  `/spike/landmarks` read frame i of each video at (i + 0.5) / 5 s. The Python landmarks
  were cut to the same frames (source frames 2, 7, 12 and so on of the 25 fps video).
- Browser: Chrome on a MacBook Air (M1), production build. Holistic on the CPU delegate
  (the baseline, as above), and Pose lite + Hand on the GPU delegate.
- Model: `transformer-frame-step6-seed2.onnx` (#169), ONNX Runtime on the CPU. All three
  sets of landmarks are normalised the same way.
- The rule was written on the issue before the run: go if Pose lite + Hand top-1 is at
  most 10 points below Python top-1 at the same frame rate.

Videos and JSON files are not committed. The videos are saved with a unique flat name
(`Greetings-48-MVI_0039.MOV`, because the same `MVI_` number appears under two classes).
With the 126 JSON files of both runs in one folder:

    uv run python scripts/check_extractor_parity.py --browser data/include50/parity190-browser

## Results

| | Python | Holistic (browser) | Pose lite + Hand (browser) |
|---|---|---|---|
| Top-1 accuracy | 84.1% (53 of 63) | 85.7% (54) | 77.8% (49) |
| Same sign as Python | | 92.1% (58) | 84.1% (53) |
| Left hand found | 87.5% | 87.7% | 75.4% |
| Right hand found | 74.5% | 74.0% | 64.8% |
| Mean frames | 12.0 | 12.0 | 12.0 |
| Not usable (no shoulders) | 0 | 0 | 0 |

Pose lite + Hand gives the same sign as Holistic on 54 of 63 videos (85.7%).

Against Holistic, Pose lite + Hand loses 7 videos and gains 2:

| Video | Sign | Python | Holistic | Pose + Hand | Holistic without missed left | Left hand missed | p(sign) Python / Holistic / Pose + Hand |
|---|---|---|---|---|---|---|---|
| MVI_4588 | Sunday | Sunday | Sunday | Pocket | Sunday | 13 of 13 | 1.00 / 0.99 / 0.09 |
| MVI_5450 | Tuesday | Tuesday | Tuesday | Time | Grey | 5 of 8 | 1.00 / 0.98 / 0.04 |
| MVI_5031 | Today | Today | Today | Paper | Marriage | 9 of 9 | 0.93 / 0.79 / 0.00 |
| MVI_4231 | Sister | Brother | Sister | Brother | Sister | 0 of 10 | 0.42 / 0.52 / 0.39 |
| MVI_5100 | Sister | Sister | Sister | Brother | Sister | 6 of 6 | 0.93 / 0.92 / 0.03 |
| MVI_4998 | Friend | Friend | Friend | weak | Friend | 3 of 8 | 1.00 / 0.99 / 0.06 |
| MVI_4999 | Friend | Friend | Friend | Bank | Friend | 4 of 8 | 1.00 / 0.98 / 0.02 |
| MVI_0053 | Good evening | Evening | Evening | Good evening | Evening | 0 of 13 | 0.32 / 0.29 / 0.52 |
| MVI_3941 | Grandmother | Grandmother | Blind | Grandmother | Blind | 0 of 21 | 0.92 / 0.02 / 0.90 |

"Left hand missed" counts the frames where Holistic found the left hand and Pose + Hand
did not. The other videos that differ are wrong on all three (MVI_0039 Hello,
MVI_3908 Mother, MVI_3770 Baby), or right on all three but changed by the test below
(MVI_4083 Family). MVI_5243 Brother is wrong on Python only.

## The missed left hands

Pose lite + Hand misses the left hand in 99 of the 661 frames where Holistic finds it
(15.0%; #183 found 13% at 25 fps). To see what these misses alone do, Holistic was scored
again with its left hand removed in exactly those frames, all other points unchanged:
top-1 drops from 85.7% to 81.0% (3 videos: Tuesday, Today, Family).

- 6 of the 7 lost videos have missed left hands. In 3 of them the left hand is missed in
  every frame where Holistic finds it (Sunday, Today, the second Sister).
- Removing the missed left hands costs Holistic 3 videos; Pose + Hand loses 5 overall.
  Only 2 of the 3 (Tuesday, Today) are among the videos Pose + Hand loses, so the missed
  left hands are part of the cause, not all of it. Sunday stays right on Holistic without
  its left hand, but not on Pose + Hand. Pose + Hand also finds the right hand less often
  (64.8% against 74.0%), which #183 did not see on its laptop.
- In 6 of the 7 lost videos, Pose + Hand gives the right sign a probability of at most
  0.09, and its top sign is a sign outside the curriculum in 5. Whether the "I'm not sure"
  rule would catch these mistakes was not measured (see the next steps).

## Decision

**Go**, by the rule written before the run: Pose lite + Hand top-1 is 6.3 points below
Python top-1 (77.8% against 84.1%), within the limit of 10.

Practice uses **Pose lite + Hand on the GPU delegate**. It is the only extractor fast
enough on phones (#183). The cost is real: about 8 points below Holistic in the browser on
these videos, partly from missed hands. Next steps, in new issues (this one does not
retrain a model):

- Try to find more hands with the Hand Landmarker (for example lower detection and
  presence thresholds) and run this check again.
- The "I'm not sure" rule (#192) was calibrated on Python landmarks. Check it on Pose +
  Hand landmarks before Practice relies on it (#212).
- If finding more hands does not close the gap, train with landmarks from Pose + Hand, or
  with hands dropped at random, so that the model copes with missing hands.

## Limits

- 63 videos: each video is 1.6 points. The difference to Python is 4 videos. A gap of a few
  points cannot be told apart from chance here.
- One laptop (MacBook Air M1, Chrome). The phone was not checked, so the earlier phone
  result of #183 is still not explained.
- Speed was not measured again; see `landmarks-fast.md`.
- Video files read at a steady 5 fps. A live camera gives uneven frames (`frame-rate.md`).
- Holistic ran on the CPU delegate only. Each extractor ran once.
