# Model card: Sanket Transformer (v0.3.0)

This card describes the model released with v0.3.0. It is a **research model**. It
recognises 262 isolated Indian Sign Language (ISL) signs from pose landmarks. It is not a
translator and it is not a finished product.

## Summary

| | |
|---|---|
| Task | Isolated sign classification, 262 classes |
| Input | Landmark sequence of one video (MediaPipe pose and hands) |
| Model | `SignTransformer`: 2 encoder layers, 4 heads, hidden size 128, 468,870 parameters |
| Data | Full INCLUDE (4,257 videos), CC BY 4.0 |
| Test result | Top-1 0.922 ± 0.007, top-5 0.984 ± 0.001, macro-F1 0.927 ± 0.007 (816 videos, 3 seeds) |
| Released checkpoint | Seed 2, chosen on validation. Test top-1 0.930 |
| Not signer independent | See "Limits" |

## Intended use

- Use it as a baseline for research on ISL recognition, and as the first step towards a
  practice tool for people who learn ISL.
- Do **not** use it to translate for Deaf people, or in a hospital, a police station or a
  court. A wrong word can cause harm. The model was not reviewed by fluent ISL signers.

## Model

`SignTransformer` reads a sequence of frames. Each frame has 75 points: 33 pose points, 21
points for the left hand and 21 points for the right hand. Each point has x, y and z. The
model also receives one detection flag for each point (the mask), so it can tell a point
that was missed from a point at the origin. This gives 300 numbers for each frame.

1. A linear layer maps each frame to 128 numbers. A sinusoidal position code is added.
2. Two Transformer encoder layers (4 heads, feed-forward width 512, dropout 0.1) process
   the frames. Padded frames do not change the result.
3. The model takes the mean over the real frames. One linear layer gives one score for each
   of the 262 classes.

## Data

| | |
|---|---|
| Dataset | Full INCLUDE (AI4Bharat and IIT Madras) |
| Videos | 4,257: 3,101 train, 340 val, 816 test |
| Classes | 262 signs in 15 categories |
| Source | Zenodo record 4010759 (videos) and Hugging Face `ai4bharat/INCLUDE` (metadata) |
| Signers | Deaf students of one school in Chennai (St. Louis School for the Deaf, Adyar) |

How the manifest is built, and the open differences from the Zenodo numbers, are in
[include.md](include.md). Two facts matter for the results:

- **18 classes have no validation video.** Validation covers 244 of the 262 classes. The
  model choice was made on this split.
- **The split follows the full dataset.** For 424 videos from INCLUDE-50, the split is
  different from v0.2.0.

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

All four models used the same protocol.

| | |
|---|---|
| Optimiser | Adam |
| Loss | Cross-entropy |
| Batch size, epochs | 16, 200 (fixed) |
| Seeds | 0, 1, 2 |
| Learning rate | 1e-3 or 3e-4. Each model took the one with the higher validation top-1 on seed 0 |
| Checkpoint | Epoch with the best validation accuracy |
| Device | GPU (T4) |

The Transformer used 3e-4. The learning-rate comparison on seed 0 is in the text of
pull request #134. GPU runs are not exactly repeatable, so a rerun can differ a little.

## Model choice

Four models were compared on the validation split only. The rule was fixed before the runs:
the highest mean validation top-1 wins, models within one standard deviation of it tie, and a
tie goes to the model with the fewest parameters.

| Model | Parameters | Val top-1 | Val top-5 | Val macro-F1 | Seconds per epoch |
|---|---:|---|---|---|---:|
| `SignTransformer` | 468,870 | **0.929 ± 0.018** | 0.977 ± 0.002 | 0.912 ± 0.021 | 1.8 |
| `SignGRU` | 198,918 | 0.889 ± 0.016 | 0.972 ± 0.004 | 0.865 ± 0.023 | 1.3 |
| `SignTCN` | 296,966 | 0.870 ± 0.018 | 0.970 ± 0.007 | 0.852 ± 0.020 | 0.9 |
| `SignSTGCN` | 346,118 | 0.760 ± 0.024 | 0.939 ± 0.004 | 0.727 ± 0.023 | 14.9 |

The Transformer won, with no tie. The values are mean ± standard deviation over 3 seeds. The
times come from GPU runs on different T4 notebooks, so compare them only roughly. The files
are in `docs/results/v0.3.0/`.

The ST-GCN style model did poorly with this shared budget. This does not show that the
architecture is bad. Beyond the shared learning-rate choice, we did not tune it.

## Results on the test split

The test split was used one time, for the three Transformer checkpoints only. No other model
was run on it. No setting was changed after the test results.

| Seed | Val top-1 | Test top-1 | Test top-5 | Test macro-F1 |
|---|---|---|---|---|
| 0 | 0.921 | 0.915 | 0.984 | 0.920 |
| 1 | 0.918 | 0.920 | 0.983 | 0.927 |
| 2 (released) | 0.950 | 0.930 | 0.985 | 0.934 |
| Mean ± std | 0.929 ± 0.018 | **0.922 ± 0.007** | 0.984 ± 0.001 | 0.927 ± 0.007 |

Random guessing gives top-1 0.004 (1 of 262). One test video is 0.0012 of top-1 (0.12
percentage points). Quote the mean of the three seeds. The released checkpoint was chosen on
validation, and its test score is the highest of the three by chance.

The files are in `docs/results/v0.3.0/test/`.

### Weakest classes on the test split

These are the classes with the lowest mean accuracy over the 3 seeds.

| Class | Test videos | Mean accuracy |
|---|---|---|
| 5. Bill | 3 | 0.33 |
| 40. I | 4 | 0.42 |
| 72. Wife | 4 | 0.42 |
| 88. cold | 4 | 0.50 |
| 38. Dress | 4 | 0.58 |
| 42. he | 4 | 0.58 |
| 46. Clothing | 4 | 0.58 |
| 66. Brother | 4 | 0.58 |
| 81. Friend | 4 | 0.58 |
| 85. slow | 4 | 0.58 |

Other classes can have the same score. Each class has 1 to 7 test videos, so one video
changes a class result by a large step. In 181 of the 262 classes, all test videos were
right for all three seeds. We did not look into why the weak classes fail. The number in a
label is not a class ID: the numbers repeat across categories.

### Weakest classes of the released checkpoint (seed 2)

Seed 2 has 12 classes with accuracy of 0.50 or lower. Each class has 3 or 4 test videos.

| Class | Test videos | Accuracy |
|---|---|---|
| 72. Wife | 4 | 0.25 |
| 5. Bill | 3 | 0.33 |
| 53. Fan | 3 | 0.33 |
| 38. Dress | 4 | 0.50 |
| 40. I | 4 | 0.50 |
| 42. he | 4 | 0.50 |
| 46. Clothing | 4 | 0.50 |
| 82. narrow | 4 | 0.50 |
| 84. small little | 4 | 0.50 |
| 85. slow | 4 | 0.50 |
| 88. cold | 4 | 0.50 |
| 89. warm | 4 | 0.50 |

In seed 2, 219 of the 262 classes have all test videos right.

## Limits

- **Not signer independent.** The metadata has no signer column. The same signer can be in
  the train, val and test splits. The test accuracy is probably higher than the accuracy for
  a new signer, a new camera or a new room. We have not measured this.
- **One school, one place.** All signers are from one school in Chennai. ISL has regional
  differences. The model may not work well for other signing styles.
- **Isolated signs only.** The model classifies one sign per video. It cannot read a
  sentence.
- **262 words only.** The model always chooses one of the 262 classes. It has no "not sure"
  answer.
- **Small data.** There are 3 to 16 training videos for each class.
- **Weak validation.** The validation split has no video for 18 classes, so the model choice
  says nothing about them.
- **Hands are often missed.** See "Preprocessing".
- **No review by signers.** No fluent ISL signer has checked the signs, the labels or this
  evaluation.
- **No translation.** The model outputs a sign label, not text in another language.

## Released checkpoint

| | |
|---|---|
| File | `transformer-seed2.pt`, attached to the GitHub release v0.3.0 |
| SHA-256 | `0c5f2980090664b53cd2ac413b3223b12ea03d9c16c59cdbf8f0fa61f969ea5d` |
| Model | `transformer`, hidden size 128, 262 classes, trained for 200 epochs, best epoch 134 |

The checksum is also in `docs/results/v0.3.0/test/released-checkpoint.sha256`.

## License and attribution

The Sanket code is licensed under AGPL-3.0-only from v0.3.0. The data come from INCLUDE,
licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The checkpoint
was trained on that data. Please cite:

> Sridhar, Ganesan, Kumar and Khapra. INCLUDE: A Large Scale Dataset for Indian Sign
> Language Recognition. ACM Multimedia 2020. https://doi.org/10.1145/3394171.3413528

Sanket does not contain any videos. It stores only the manifest of paths, labels and splits.

## Earlier version

v0.2.0 was a GRU baseline on INCLUDE-50 (50 classes, 943 videos, test top-1 0.885 on 191
videos, one seed). Do not compare it with v0.3.0. The data, the classes and the splits are
different. The v0.2.0 card is in the Git history at the tag `v0.2.0`.

## Reproduce

| What | Where |
|---|---|
| Videos | Zenodo, record 4010759: https://zenodo.org/records/4010759 |
| Metadata (labels, splits) | Hugging Face: https://huggingface.co/datasets/ai4bharat/INCLUDE |
| Landmarks | [landmarks.md](landmarks.md) |
| Run a model | [experiments.md](experiments.md) |
| Original code | https://github.com/AI4Bharat/INCLUDE |

From the repository root, with the landmarks in `data/include50`. Use `--device cuda` on a
GPU. The committed runs used a T4. A rerun writes its summary outside `docs/results`, so the
committed result stays as it is, and the numbers can differ a little.

```bash
uv sync
uv run python scripts/run_experiment.py --model transformer --manifest src/sanket/include.csv --learning-rate 0.0003 --device cuda --output data/include50/results/transformer-summary.json
```

To see the model choice from the committed summaries:

```bash
uv run python scripts/compare_models.py docs/results/v0.3.0
```

The test split was read once, with this command for each seed N (0, 1 and 2). Do not use it
to choose a model. The checkpoints are not in the repository.

```bash
uv run python scripts/evaluate_include50.py --split test --manifest src/sanket/include.csv --checkpoint data/include50/checkpoints/transformer/seedN.pt --output data/include50/results/test-seedN.json
```
