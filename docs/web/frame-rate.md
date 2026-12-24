# Accuracy at lower frame rates

Issue #161. The training videos have about 25 frames per second. The browser finds
landmarks at 1.5 to 4.6 frames per second (`landmarks-browser.md`). This page measures
how much accuracy the released model loses when it sees fewer frames.

## Method

- Model: Transformer, seed 2, from release v0.3.0 (checkpoint epoch 134).
- Videos: the 340 videos of the **validation** split of full INCLUDE. The test split
  was not used.
- Each raw video is cut, then normalised and scored, as the browser would do it:
  - **even 1/k**: keep frames 0, k, 2k and so on (a steady rate of about 25/k fps);
  - **random 1/k**: keep as many frames, chosen at random in their order (an uneven
    rate, like a busy phone). Seed 0.
- A video with no frame with both shoulders left after the cut would count as wrong.
  None was lost.

Run it again with:

    uv run python scripts/frame_rate_study.py \
      --checkpoint data/include50/checkpoints/transformer-colab/seed2.pt

## Results

| Setting | About fps | Mean frames | Unusable | Top-1 | Top-5 |
|---|---|---|---|---|---|
| all frames | 25.0 | 64.1 | 0 | 0.950 | 0.979 |
| even 1/2 | 12.5 | 32.3 | 0 | 0.624 | 0.859 |
| even 1/3 | 8.3 | 21.7 | 0 | 0.488 | 0.750 |
| even 1/5 | 5.0 | 13.2 | 0 | 0.471 | 0.744 |
| even 1/6 | 4.2 | 11.1 | 0 | 0.447 | 0.735 |
| random 1/2 | 12.5 | 32.3 | 0 | 0.588 | 0.841 |
| random 1/3 | 8.3 | 21.7 | 0 | 0.456 | 0.688 |
| random 1/5 | 5.0 | 13.2 | 0 | 0.368 | 0.682 |
| random 1/6 | 4.2 | 11.1 | 0 | 0.382 | 0.665 |

## Decision

Rule (from the issue): top-1 at about 5 fps must be within 5 points of the full rate.

| Setting | Top-1 drop | Result |
|---|---|---|
| even 1/5 | 47.9 points | fails |
| random 1/5 | 58.2 points | fails |

**The released model cannot be used for Practice at browser frame rates.** Half the
frame rate already loses 33 points.

## Why

The model gives each frame a position encoding by its index, and it was trained only
on videos at about 25 fps. At 5 fps a sign covers 5 times fewer positions, so to the
model it looks 5 times faster than any sign it has seen. Uneven gaps make it worse.

## What Practice needs

- The browser should send frames at a steady rate, with their times, not as fast as
  it can.
- The model must be trained with lower and uneven frame rates (frame-rate
  augmentation), then checked again with this script. Settings are chosen on the
  validation split only, as in the shared protocol.
- Until then, a Practice result from the browser cannot be trusted.

## Step 1 of #169: interpolation, no training

Issue #169 first tries to fix the drop without training: after the cut, the gaps are
filled back to the full rate by linear interpolation, using the time of each kept
frame. Kept frames stay as they are. In a filled frame, a point is found only if both
kept frames around it have it. Same model, videos and seed as above.

    uv run python scripts/frame_rate_study.py \
      --checkpoint data/include50/checkpoints/transformer-colab/seed2.pt --interpolate

| Setting | About fps | Mean frames | Unusable | Top-1 | Top-5 |
|---|---|---|---|---|---|
| all frames | 25.0 | 64.1 | 0 | 0.950 | 0.979 |
| even 1/2 | 12.5 | 63.6 | 0 | 0.924 | 0.968 |
| even 1/3 | 8.3 | 63.1 | 0 | 0.912 | 0.974 |
| even 1/5 | 5.0 | 62.2 | 0 | 0.865 | 0.959 |
| even 1/6 | 4.2 | 61.5 | 0 | 0.829 | 0.959 |
| random 1/2 | 12.5 | 62.0 | 0 | 0.894 | 0.971 |
| random 1/3 | 8.3 | 60.4 | 0 | 0.856 | 0.959 |
| random 1/5 | 5.0 | 56.8 | 0 | 0.668 | 0.876 |
| random 1/6 | 4.2 | 55.5 | 0 | 0.638 | 0.832 |

| At about 5 fps | Without interpolation | With interpolation | Drop from full rate | Rule (at most 5) |
|---|---|---|---|---|
| even 1/5 | 0.471 | 0.865 | 8.5 points | fails |
| random 1/5 | 0.368 | 0.668 | 28.2 points | fails |

Interpolation brings steady frames from 0.471 back to 0.865, but not within 5 points.
Uneven frames stay far below: random cuts often lose the start and end of a sign
(fewer mean frames), and long gaps are filled with straight lines. Step 1 is not
enough, so step 2 (training with frame-rate augmentation) is needed. Interpolation
can still be used together with a retrained model.

## Step 2 of #169: training with frame-rate augmentation

Each training video is shown, in each epoch, at a random step k from 1 to 6. With
k = 1 it is unchanged. Otherwise as many frames as every k-th frame would keep are
chosen at random, in their order, so the model sees both lower and uneven rates.
Validation videos are not changed. The option is `--max-frame-step` (default 1: off).
Everything else is the shared protocol: Transformer, full INCLUDE, 200 epochs, batch 16,
hidden size 128, seeds 0, 1 and 2. Trained on Kaggle (one T4 GPU, about 1.7 s per epoch).

    uv run python scripts/run_experiment.py --model transformer \
      --manifest src/sanket/include.csv --max-frame-step 6 --learning-rate 3e-4 --device cuda

### Learning rate

Chosen on the validation top-1 of seed 0, as in the shared protocol: 3e-4. Seeds 1 and 2
at 1e-3 ran in the same Kaggle session to save a second run; they were not used to
choose. Both summaries are in `docs/results/v0.4.0/`.

| Learning rate | Seed 0 | Seed 1 | Seed 2 | Mean |
|---|---|---|---|---|
| 1e-3 | 0.815 | 0.747 | 0.729 | 0.764 |
| **3e-4 (chosen)** | **0.944** | 0.947 | 0.959 | 0.950 |

### Full rate

Validation top-1 with all frames, against the v0.3.0 Transformer (same protocol and
learning rate, no augmentation):

| Seed | v0.3.0 | With augmentation | Change |
|---|---|---|---|
| 0 | 0.921 | 0.944 | +2.4 points |
| 1 | 0.918 | 0.947 | +2.9 points |
| 2 | 0.950 | 0.959 | +0.9 points |
| Mean | 0.929 | 0.950 | +2.1 points |

The augmentation does not cost accuracy at the full rate: it gains 2.1 points.

### Lower frame rates

The study above, run on each of the 3 new checkpoints of the 3e-4 run (validation split,
seed 0 for the random cuts, no interpolation). The 1e-3 trial saves to the same folder
name, so the SHA-256 of seed 2 in `onnx.md` is the check that the right one is used.

    for s in 0 1 2; do
      uv run python scripts/frame_rate_study.py \
        --checkpoint data/include50/checkpoints/transformer-frame-step6/seed$s.pt
    done

Top-1:

| Setting | About fps | Seed 0 | Seed 1 | Seed 2 | Mean | Drop from full rate |
|---|---|---|---|---|---|---|
| all frames | 25.0 | 0.944 | 0.947 | 0.959 | 0.950 | |
| even 1/2 | 12.5 | 0.938 | 0.935 | 0.941 | 0.938 | 1.2 points |
| even 1/3 | 8.3 | 0.929 | 0.947 | 0.944 | 0.940 | 1.0 points |
| even 1/5 | 5.0 | 0.929 | 0.932 | 0.926 | 0.929 | 2.1 points |
| even 1/6 | 4.2 | 0.906 | 0.915 | 0.926 | 0.916 | 3.4 points |
| random 1/2 | 12.5 | 0.935 | 0.932 | 0.941 | 0.936 | 1.4 points |
| random 1/3 | 8.3 | 0.926 | 0.926 | 0.929 | 0.927 | 2.3 points |
| random 1/5 | 5.0 | 0.879 | 0.868 | 0.900 | 0.882 | 6.8 points |
| random 1/6 | 4.2 | 0.879 | 0.844 | 0.876 | 0.867 | 8.3 points |

Rule at about 5 fps (at most 5 points below the full rate of the same seed):

| Seed | even 1/5 | Result | random 1/5 | Result |
|---|---|---|---|---|
| 0 | 1.5 points | passes | 6.5 points | fails |
| 1 | 1.5 points | passes | 7.9 points | fails |
| 2 | 3.2 points | passes | 5.9 points | fails |

Before the augmentation, the released model fell to 0.471 (even 1/5) and 0.368
(random 1/5).

With `--interpolate`, the new models do slightly worse at 5 fps (mean 0.916 for even
1/5, 0.874 for random 1/5), so interpolation is not needed with them.

### Decision

- **Steady 5 fps passes on all 3 seeds** (at most 3.2 points below the full rate), and
  the full rate gains 2.1 points.
- Uneven 5 fps misses the rule by 0.9 to 2.9 points. Random cuts can leave long gaps
  that a browser sending frames at a steady rate does not have. The maintainers decided
  that steady 5 fps is enough to close #169, with no more tuning for uneven frames.
- For Practice: the browser should send frames at a steady rate of about 5 fps or more,
  without interpolation, to the new Transformer seed 2 (the best on validation, 0.959),
  exported to ONNX as in `onnx.md`. The checkpoints and the ONNX file are not in the
  repository. The test split was not used.

## Camera capture in the browser (#191)

Practice records 3 seconds and keeps, for every 200 ms, the camera frame nearest to that
time (`web/lib/capture/schedule.ts`). That is 15 frames at a steady 5 fps when the camera
is fast enough. A time with no frame within half an interval (100 ms) is missing.

The gaps between the picked frames were measured with the spike page
`/spike/capture` (`npm run dev`, then record). Each line is one recording of 3 seconds.
Frame times come from `requestVideoFrameCallback` (the capture time when the browser
gives it).

| Device | Recordings | Picked | Mean gap | Shortest and longest gap | Largest distance from the schedule | Camera rate |
|---|---|---|---|---|---|---|
| MacBook Air M1, built-in camera, Chrome 159 | 3 | 45 of 45 | 197.5 to 199.9 ms | 166.9 to 202.8 ms | 28.3 ms | 29.6 to 30 fps |
| vivo Y100A, front camera, Chrome 159 (Android) | 3 | 45 of 45 | 194.6 to 200.2 ms | 129.2 to 256.7 ms | 48.9 ms | 13.1 to 15.1 fps |

The phone test used the Chrome flag "Insecure origins treated as secure" for the Mac's
address on the Wi-Fi, because a camera needs HTTPS or localhost.

What this means:

- No time of the schedule was missing on either device.
- On the laptop the frames are almost steady: every gap is within 34 ms of 200 ms.
- The phone camera gives only about 15 fps indoors, so a picked frame can be up to about
  33 ms from its time even with a perfect camera, and its frames come less evenly. The
  gaps vary from 129 to 257 ms.
- That is much closer to the steady case than to the "random 1/5" setting of the study
  above. Random cuts keep 1 frame in 5 anywhere, so their gaps are often 400 ms or more,
  and they lose 6.8 points. The steady case loses 2 points on average. So the real gaps
  are not much worse than the steady case. The accuracy with these frames is not
  measured here: that needs the checker (M8) and the landmarks of #190.
- Only 3 recordings on one laptop and one phone. A slower phone, or a dark room where the
  camera drops to a lower rate, can leave times missing. The capture reports missing
  times; M8 decides what to do with them.

The "too dark" check (mean brightness below 40 of 255 on a 32 × 24 copy of the preview)
showed "It is too dark" on the laptop with the room light off, and the recording waited.
