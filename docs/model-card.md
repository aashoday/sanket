# Model card: Sanket baseline (v0.2.0)

This card describes the first trained model of Sanket. It is a **research baseline**. It
recognises 50 isolated Indian Sign Language (ISL) signs from pose landmarks. It is not a
translator and it is not a finished product.

## Summary

| | |
|---|---|
| Task | Isolated sign classification, 50 classes |
| Input | Landmark sequence of one video (MediaPipe pose and hands) |
| Model | `SignGRU`: one GRU layer (hidden size 128) and one linear layer, about 172,000 parameters |
| Data | INCLUDE-50 (943 videos), CC BY 4.0 |
| Test result | Top-1 0.885, top-5 0.984, macro-F1 0.863 (191 videos) |
| Not signer independent | See "Limits" |

## Intended use

- Use it as a baseline for research on ISL recognition, and as the first step towards a
  practice tool for people who learn ISL.
- Do **not** use it to translate for Deaf people, or in a hospital, a police station or a
  court. A wrong word can cause harm. The model was not reviewed by fluent ISL signers.

## Model

`SignGRU` reads a sequence of frames. Each frame has 75 points: 33 pose points, 21 points
for the left hand and 21 points for the right hand. Each point has x, y and z. The model
also receives one detection flag for each point (the mask), so it can tell a point that
was missed from a point at the origin. This gives 300 numbers for each frame. The output is
one score for each of the 50 classes.

## Data

| | |
|---|---|
| Dataset | INCLUDE-50, a 50-sign subset of INCLUDE (AI4Bharat and IIT Madras) |
| Videos | 943: 675 train, 77 val, 191 test |
| Classes | 50 signs in 15 categories |
| Source | Zenodo record 4010759 (videos) and Hugging Face `ai4bharat/INCLUDE` (metadata) |
| Signers | Deaf students of one school in Chennai (St. Louis School for the Deaf, Adyar) |

The published INCLUDE-50 split has 958 rows. The upstream metadata lists 15 rows twice or
with a label that does not match the video folder. We removed them (14 label mismatches and
1 exact repeat). The test split therefore has 191 videos, not 192. Details are in
[include50.md](include50.md) and `src/sanket/include50.SOURCE.md`.

## Preprocessing

1. MediaPipe HolisticLandmarker 1.3.0 runs on the CPU and gives landmarks for every frame.
   Points that it does not find are stored as zeros, and the mask says they are missing.
   There is no interpolation.
2. Each video is centred on the middle of the shoulders and scaled by the shoulder width
   (one centre and one scale for the whole video, so body movement is kept). The depth axis
   is scaled but not centred.

In a check of 10 videos, MediaPipe found the pose in every frame but the hands in only about
75% of the frames (see [landmark-check.md](landmark-check.md)). Missed hands are a main
risk for this model.

## Training

| | |
|---|---|
| Optimiser | Adam, learning rate 0.001 |
| Loss | Cross-entropy |
| Batch size, epochs | 16, 50 (fixed) |
| Seed | 0 |
| Device | CPU |
| Checkpoint | Epoch with the best validation accuracy: epoch 49 |

This is one run with one seed. We did not search for better settings. The validation
accuracy was still rising at epoch 50, so a longer run may give a better result. The test
split was used one time, after the settings were fixed.

## Results

| Split | Videos | Top-1 | Top-5 | Macro-F1 |
|---|---|---|---|---|
| val | 77 | 0.896 | 0.987 | 0.888 |
| test | 191 | 0.885 | 0.984 | 0.863 |

Random guessing gives top-1 0.02 (1 of 50). On the test split the model is right for 169
of 191 videos.

The best epoch was chosen on the validation split, so the validation numbers are a little
optimistic. The test numbers are the ones to quote.

### Weakest classes on the test split

| Class | Test videos | Accuracy |
|---|---|---|
| 78. Girl | 2 | 0.00 |
| 78. Year | 7 | 0.43 |
| 34. Pen | 2 | 0.50 |
| 2. quiet | 3 | 0.67 |
| 53. Fan | 3 | 0.67 |
| 61. Summer | 3 | 0.67 |
| 64. Fall | 3 | 0.67 |
| 79. short | 6 | 0.67 |

These are the eight lowest classes, in order. Other classes can also have 0.67. Each
class has very few test videos, so one video changes a class result by a large step. Read
these numbers as a rough guide. We did not look into why these classes fail. The number in
a label is not a class ID: the numbers repeat across categories (for example `78. Girl` and
`78. Year`).

## Limits

- **Not signer independent.** The metadata has no signer column. The same signer can be in
  the train, val and test splits. The test accuracy is probably higher than the accuracy for
  a new signer, a new camera or a new room. We have not measured this.
- **One school, one place.** All signers are from one school in Chennai. ISL has regional
  differences. The model may not work well for other signing styles.
- **Isolated signs only.** The model classifies one sign per video. It cannot read a
  sentence.
- **50 words only.** The model always chooses one of the 50 classes. It has no "not sure"
  answer.
- **Small data.** There are about 14 training videos for each class.
- **No review by signers.** No fluent ISL signer has checked the signs, the labels or this
  evaluation.
- **No translation.** The model outputs a sign label, not text in another language.

## Attribution

The data come from INCLUDE, licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Please cite:

> Sridhar, Ganesan, Kumar and Khapra. INCLUDE: A Large Scale Dataset for Indian Sign
> Language Recognition. ACM Multimedia 2020. https://doi.org/10.1145/3394171.3413528

Sanket does not contain any videos. It stores only the manifest of paths, labels and splits.

## Reproduce

Follow [include50.md](include50.md) to get the videos. Then, from the repository root:

```bash
uv sync --extra extract
uv run --extra extract python scripts/extract_include50.py
uv run python scripts/train_include50.py
uv run python scripts/evaluate_include50.py --split val
uv run python scripts/evaluate_include50.py
```

The last command reads the test split. Run it only when the model is final. The seed is
fixed, but results can differ a little on another machine.
