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
