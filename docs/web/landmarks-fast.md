# Faster landmarks in the browser

> **Changed:** the loaders use versioned folders. For the files in `web/lib/practice/checker-files.json`, run `npm run checker-files` in `web/` instead of copying them by hand. Other files keep their paths. For a locally exported sign model, use the folder given by `web/lib/practice/address.mjs`.

Spike for issue #158. Test page: `web/app/spike/landmarks`, at `/spike/landmarks`. It compares
the Holistic extractor of #146 with Pose Landmarker + Hand Landmarker in a Web Worker.

## Setup

- Package: `@mediapipe/tasks-vision` 1.3.0.
- Models in `web/public/models/` (git-ignored): `pose_landmarker_lite.task` 5.6 MB,
  `pose_landmarker_full.task` 9.0 MB, `hand_landmarker.task` 7.5 MB, and the existing
  `holistic_landmarker.task` 14 MB.

```bash
cd web/public/models
B=https://storage.googleapis.com/mediapipe-models
curl -fLO $B/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task
curl -fLO $B/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task
curl -fLO $B/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task
```

- Output: the same 75-point layout as `web/lib/landmarks.ts` (pose 0-32, left hand 33-53,
  right hand 54-74), with the mask. x and z are multiplied by width / height.
- Left and right hand: the Hand Landmarker handedness label is not used, because it assumes a
  mirrored image. Each hand is matched to the pose wrists (pose 15 left, 16 right) by the smallest
  total wrist distance.

## Method

- Videos: the 10 INCLUDE val videos of #146, 25 fps, read frame by frame by seeking, none dropped.
  A new extractor is created for each video.
- "FPS" is detection time only (pose + hand, measured inside the worker). Including
  `createImageBitmap` and the worker round trip lowered it by 0.0 to 0.3 fps.
- Laptop: Linux Mint. Phone: Oppo A58, Chrome, production build (`npm run start`), USB port
  forwarding. Each configuration was run once.
- Delegates: CPU and GPU. Full on GPU was not run.

## Speed

Detection fps per video (laptop / phone).

| Video | Frames | Lite CPU | Lite GPU | Full CPU |
| --- | --- | --- | --- | --- |
| MVI_0039 | 52 | 4.5 / 2.0 | 10.5 / 3.6 | 4.1 / 1.5 |
| MVI_3269 | 61 | 4.7 / 2.0 | 11.7 / 3.2 | 4.1 / 1.8 |
| MVI_3837 | 40 | 4.3 / 1.9 | 10.2 / 2.9 | 3.8 / 1.6 |
| MVI_3866 | 75 | 4.9 / 2.1 | 12.6 / 3.5 | 4.2 / 1.8 |
| MVI_3909 | 71 | 4.7 / 2.0 | 12.6 / 3.4 | 3.9 / 1.8 |
| MVI_4745 | 64 | 4.6 / 2.0 | 12.8 / 3.3 | 4.0 / 1.4 |
| MVI_5178 | 64 | 4.7 / 2.1 | 12.4 / 3.2 | 4.2 / 1.5 |
| MVI_5448 | 54 | 3.9 / 1.9 | 11.2 / 3.1 | 3.8 / 1.5 |
| MVI_8561 | 67 | 4.8 / 2.4 | 13.5 / 3.8 | 4.6 / 1.9 |
| MVI_9013 | 72 | 4.5 / 2.0 | 12.5 / 3.4 | 4.0 / 1.4 |

The phone rows were matched to videos by frame count and hand rates. MVI_4745 and MVI_5178
both have 64 frames and were matched by selection order.

Means over the 10 videos.

| Extractor | Delegate | Laptop fps (pose ms + hand ms) | Phone fps (pose ms + hand ms) |
| --- | --- | --- | --- |
| Pose lite + Hand | CPU | 4.56 (75 + 147) | 2.04 (157 + 336) |
| Pose lite + Hand | GPU | 12.0 (34 + 48) | 3.34 (133 + 166) |
| Pose full + Hand | CPU | 4.07 (103 + 145) | 1.62 (251 + 373) |
| Holistic (#146, video) | CPU / GPU | 4.56 (10 videos) / 4.5 (one video) | not measured on these videos |
| Holistic (#146, camera) | CPU / GPU | 4.1 / not run | 2.3 / 1.5 |

Model load time per video: laptop 560 to 790 ms (first run 1417 ms). Phone: 1.0 to 1.5 s on CPU
and 1.5 to 2.2 s on GPU.

## Points compared with Holistic

Laptop, 10 videos, x and y only, in units of the Holistic median shoulder width. Only points
present in both files are compared.

| Candidate | Pose | Left hand | Right hand | Left/right swapped |
| --- | --- | --- | --- | --- |
| Lite, CPU | 0.038 | 0.010 | 0.009 | 3 of 345 frames |
| Lite, GPU | 0.040 | 0.015 | 0.012 | 2 of 350 frames |
| Full, CPU | 0.067 | 0.010 | 0.009 | 3 of 345 frames |

The largest per-video distance is the left hand of MVI_5448: 0.130 (lite CPU), 0.165 (lite GPU),
0.127 (full CPU). Other videos are at most 0.014 (CPU) and 0.019 (GPU) for the left hand.

Detection agreement with Holistic (lite CPU; full CPU is identical):

| Hand | Both | Only Holistic | Only candidate |
| --- | --- | --- | --- |
| Left | 416 | 65 | 3 |
| Right | 429 | 24 | 15 |

On lite GPU: left 417 / 64 / 6, right 435 / 18 / 17.

## Hand detection rate

Left / right, in percent of frames.

| Video | Holistic, laptop CPU | Lite + Hand, laptop CPU | Lite + Hand, phone GPU |
| --- | --- | --- | --- |
| MVI_0039 | 100.0 / 73.1 | 100.0 / 76.9 | 100.0 / 76.9 |
| MVI_3269 | 68.9 / 82.0 | 67.2 / 80.3 | 65.6 / 80.3 |
| MVI_3837 | 100.0 / 55.0 | 100.0 / 55.0 | 100.0 / 55.0 |
| MVI_3866 | 100.0 / 73.3 | 100.0 / 81.3 | 100.0 / 82.7 |
| MVI_3909 | 87.3 / 78.9 | 84.5 / 71.8 | 85.9 / 73.2 |
| MVI_4745 | 71.9 / 75.0 | 51.6 / 76.6 | 46.9 / 75.0 |
| MVI_5178 | 82.8 / 89.1 | 71.9 / 85.9 | 75.0 / 87.5 |
| MVI_5448 | 68.5 / 85.2 | 27.8 / 85.2 | 59.3 / 83.3 |
| MVI_8561 | 29.9 / 41.8 | 14.9 / 41.8 | 22.4 / 43.3 |
| MVI_9013 | 75.0 / 73.6 | 65.3 / 59.7 | 61.1 / 59.7 |
| Mean | 78.4 / 72.7 | 68.3 / 71.5 | 71.6 / 71.7 |

The GPU delegate gives different hand rates from the CPU delegate, and the phone GPU differs from
the laptop GPU on some videos (MVI_5448 left: 59.3% on the phone, 31.5% on the laptop;
MVI_4745 left: 46.9% and 65.6%).

## Camera

Live camera on the phone, one run each, right hand raised only, Pose lite + Hand.

| Delegate | Preview | Frames | FPS | Left hand | Right hand |
| --- | --- | --- | --- | --- | --- |
| CPU | not mirrored | 20 | 1.6 | 0.0% | 65.0% |
| CPU | mirrored | 17 | 1.6 | 0.0% | 82.4% |
| GPU | not mirrored | 33 | 3.1 | 0.0% | 72.7% |

The landmarks are read from the camera frame with `createImageBitmap(video)`. The mirror is a
CSS transform on the preview only. With the mirrored preview the hand stayed on the right side.

## 3-second check

A 3 s recording at 25 fps is 75 frames. These times are computed from the mean detection fps
above, not from a separate timed run.

| Device | Delegate | Time for 75 frames | Frame rate that fits in 5 s |
| --- | --- | --- | --- |
| Laptop | GPU | 6.3 s | 20 fps |
| Laptop | CPU | 16.4 s | 7.6 fps |
| Phone | GPU | 22.5 s | 5.6 fps |
| Phone | CPU | 36.8 s | 3.4 fps |

Model loading (about 0.6 to 2.2 s) must happen before the recording to stay out of the 5 s.

## Findings

- On CPU, Pose + Hand gives no speedup over Holistic: laptop 4.56 vs 4.56 fps (same 10 videos), phone
  2.04 fps (video) vs 2.3 fps (Holistic, camera).
- On GPU, Pose lite + Hand is 2.7 times faster than Holistic on the laptop (12.0 fps on 10 videos vs 4.5 fps on one video) and
  2.1 times on the phone (3.1 fps camera vs 1.5 fps Holistic camera).
- The Hand Landmarker takes 56% to 68% of the time per frame in every configuration and does not
  depend on the pose model.
- Pose full is slower than lite on CPU (laptop 4.07 vs 4.56 fps, phone 1.62 vs 2.04 fps) and
  differs more from Holistic (0.067 vs 0.038).
- Where both extractors find a hand, the pooled mean distance is 0.010 to 0.015 (left) and
  0.009 to 0.012 (right) of a shoulder width. Per video, apart from MVI_5448, the left hand
  reaches 0.019 and the right hand 0.020. MVI_5448 is the outlier: left 0.127 to 0.165,
  right 0.026 to 0.034.
- The Hand Landmarker misses the left hand in 13% of the frames where Holistic finds it (right
  hand: 4% to 5%).
- Left/right assignment by wrist matching swapped 2 to 3 of about 350 two-hand frames, and did not
  change with the mirrored preview.

## Limits

- Each configuration was run once on all 10 videos, except Holistic on the laptop GPU (one video). On the phone, an earlier run of two of the videos with
  Pose lite + Hand on CPU gave 1.2 and 1.0 fps, against a mean of 2.04 fps in the full run. The
  cause was not found.
- Holistic was not run on the phone on these 10 videos. Its phone numbers are single camera runs
  of 24 and 33 frames.
- Pose full was not run on GPU.
- The landmark JSONs do not record the delegate. The comparison script takes it from the folder
  that is passed in, and prints both folder paths at the top of its output.
- Whether a classifier trained on Holistic landmarks keeps its accuracy on these landmarks was
  not tested.
- In dev mode, the phone batch failed from the second video on, after the USB connection to the
  dev server was lost. The phone numbers above were measured on the production build.
- The left/right assignment was measured before the aspect fix in the wrist matching
  (review of #183). A few left/right choices may change; the numbers were not re-measured.

## Recommendation

- M4 must test **Pose lite + Hand with the GPU delegate**, against Holistic as the baseline. It is
  the only configuration faster than Holistic on both devices, and lite is faster than full.
- On the phone, only about 5 frames per second fit a 3 s clip in 5 s, so M4 should run the
  classifier on landmarks sampled at about 5 fps (see #169).
- M4 should check the effect of the missed left hands, 13% of the frames where Holistic finds one.
- On CPU there is no reason to prefer Pose + Hand over Holistic.
