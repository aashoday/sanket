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
