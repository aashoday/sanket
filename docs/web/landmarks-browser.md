# Landmark extraction in the browser

> **Changed:** the loaders use versioned folders. For the files in `web/lib/practice/checker-files.json`, run `npm run checker-files` in `web/` instead of copying them by hand. Other files keep their paths. For a locally exported sign model, use the folder given by `web/lib/practice/address.mjs`.

Spike for issue #146. Test page: `web/app/spike/landmarks`, at `/spike/landmarks`.

## Setup

- Package: `@mediapipe/tasks-vision` 1.3.0, the same version number as Python `mediapipe`.
- Model: `holistic_landmarker.task`, copied from `data/include50/`.
- Output: `landmarks` (T, 75, 3), `mask` (T, 75) and `label`. As in Python, x and z are
  multiplied by width / height.

Run these in `web/` before starting the page:

```bash
mkdir -p public/models
cp -r node_modules/@mediapipe/tasks-vision/wasm public/wasm
cp ../data/include50/holistic_landmarker.task public/models/
```

## Results

| Device | Input | Delegate | Frames | FPS | Left hand | Right hand |
| --- | --- | --- | --- | --- | --- | --- |
| Laptop (Linux Mint) | Video file | CPU | 56 | 4.1 | 82.1% | 85.7% |
| Laptop (Linux Mint) | Video file | GPU | 56 | 4.5 | 83.9% | 87.5% |
| Laptop (Linux Mint) | Camera | CPU | 48 | 4.1 | 0.0% | 64.6% |
| Oppo A58 (Chrome) | Camera | CPU | 33 | 2.3 | 0.0% | 48.5% |
| Oppo A58 (Chrome) | Camera | GPU | 24 | 1.5 | 70.8% | 0.0% |

Each row is a single run. For files, FPS counts detection time only. For the camera,
it is the rate of the whole recording loop. The laptop camera sign used the right hand.

## Findings

- The page runs on a laptop and a phone. The phone used USB port forwarding.
- Through a temporary Cloudflare tunnel, the phone showed "Failed to fetch". Cause not found.
- All measured rates are far below 25 fps, the rate of the source video that was checked.
  The frame rate of the training data was not measured.
- The phone GPU run detected only the left hand, unlike the CPU run. The hand used was
  not controlled, so this is unexplained.

## INCLUDE val videos

Laptop, CPU delegate, 25 fps. The JSON files are kept locally for the comparison.

| Video | Sign | Frames | FPS | Left hand | Right hand |
| --- | --- | --- | --- | --- | --- |
| MVI_5178 | loud | 64 | 4.6 | 82.8% | 89.1% |
| MVI_8561 | Dog | 67 | 4.5 | 29.9% | 41.8% |
| MVI_3837 | Hat | 40 | 4.6 | 100.0% | 55.0% |
| MVI_3866 | Red | 75 | 4.6 | 100.0% | 73.3% |
| MVI_5448 | Monday | 54 | 4.6 | 68.5% | 85.2% |
| MVI_0039 | Hello | 52 | 4.5 | 100.0% | 73.1% |
| MVI_9013 | Window | 72 | 4.4 | 75.0% | 73.6% |
| MVI_4745 | Teacher | 64 | 4.6 | 71.9% | 75.0% |
| MVI_3909 | Father | 71 | 4.6 | 87.3% | 78.9% |
| MVI_3269 | House | 61 | 4.6 | 68.9% | 82.0% |

These rates are not yet compared with Python MediaPipe.
