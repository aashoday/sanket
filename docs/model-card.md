# Model card: Sanket Transformer

This card describes two models: the frame-rate Transformer of v0.4.0, which Practice uses,
and the Transformer released with v0.3.0. Both are **research models**. They recognise 262
isolated Indian Sign Language (ISL) signs from pose landmarks. They are not translators and
they are not finished products.

## v0.4.0: frame-rate Transformer

This model was made in #169 so that it works at the low frame rates of a browser. It has
the same architecture, data, preprocessing and splits as the v0.3.0 model below. Only the
training changed. The details of the frame-rate work are in
[web/frame-rate.md](web/frame-rate.md).

| | |
|---|---|
| Model | `SignTransformer`, the same as v0.3.0: 468,870 parameters |
| Training change | Frame-rate augmentation, `max_frame_step` 6 |
| Test result | Top-1 0.937 ± 0.009, top-5 0.995 ± 0.001, macro-F1 0.939 ± 0.010 (816 videos, 3 seeds) |
| Released checkpoint | Seed 2, chosen on validation. Test top-1 0.945 |
| Used by | Practice, through the ONNX file in [web/onnx.md](web/onnx.md) |

### Training

The shared protocol of v0.3.0 (Adam, cross-entropy, batch size 16, 200 epochs, seeds 0, 1
and 2, the checkpoint of the best validation epoch), with one change: in each epoch, each
training video is shown at a random frame step k from 1 to 6. With k = 1 it is unchanged.
Otherwise as many frames as every k-th frame would keep are chosen at random, in their
order. Validation and test videos are not changed.

| | |
|---|---|
| `max_frame_step` | 6 |
| Learning rate | 3e-4, chosen on the validation top-1 of seed 0 (1e-3 gave 0.815) |
| Best epochs | 145, 120 and 195 for seeds 0, 1 and 2 |
| Device | GPU (T4) on Kaggle, about 1.6 s per epoch |

The summaries are in `docs/results/v0.4.0/`.

### Model choice

The rule was fixed in #173 before the test run: the model is chosen on validation, and the
test result only reports it. The frame-rate model has the higher validation top-1 (0.950
against 0.929 for v0.3.0), so Practice uses it instead of v0.3.0. Seed 2 has the best
validation top-1 of the three seeds (0.959), so it is the released checkpoint.

### Validation at lower frame rates

Validation split, 340 videos, top-1 mean of the 3 seeds. The validation split covers 244
of the 262 classes; the other 18 classes were not checked. "Even 1/k" keeps every k-th
frame; "random 1/k" keeps as many frames, chosen at random in their order.

| Setting | About fps | v0.3.0 seed 2 | v0.4.0 mean |
|---|---|---|---|
| all frames | 25.0 | 0.950 | 0.950 |
| even 1/2 | 12.5 | 0.624 | 0.938 |
| even 1/5 | 5.0 | 0.471 | 0.929 |
| random 1/2 | 12.5 | 0.588 | 0.936 |
| random 1/5 | 5.0 | 0.368 | 0.882 |

At a steady 5 fps the model is within 5 points of its full rate on all 3 seeds. At an
uneven 5 fps it is 5.9 to 7.9 points below. The maintainers accepted this in #169: the
browser sends frames at a steady rate. These numbers come from validation only. The test
split was not used for lower frame rates.

### Results on the test split

The test split was used one time for this model, for its three checkpoints, at the full
frame rate only (#173). No setting was changed after the test results.

| Seed | Val top-1 | Test top-1 | Test top-5 | Test macro-F1 |
|---|---|---|---|---|
| 0 | 0.944 | 0.939 | 0.995 | 0.945 |
| 1 | 0.947 | 0.926 | 0.995 | 0.927 |
| 2 (released) | 0.959 | 0.945 | 0.994 | 0.945 |
| Mean ± std | 0.950 ± 0.008 | **0.937 ± 0.009** | 0.995 ± 0.001 | 0.939 ± 0.010 |

Against the v0.3.0 Transformer (top-1 0.922 ± 0.007), the mean test top-1 is 1.5 points
higher and top-5 is 1.1 points higher. Each seed is higher than the v0.3.0 seed with the
same number. Quote the mean of the three seeds. One test video is 0.12 percentage points of
top-1.

The files are in `docs/results/v0.4.0/test/`.

### Weakest classes on the test split

The classes with the lowest mean accuracy over the 3 seeds:

| Class | Test videos | Mean accuracy |
|---|---|---|
| 62. Parent | 4 | 0.25 |
| 72. Wife | 4 | 0.33 |
| 38. Dress | 4 | 0.50 |
| 40. I | 4 | 0.50 |
| 38. Page | 3 | 0.56 |
| 60. Mother | 4 | 0.58 |
| 93. young | 4 | 0.58 |

The next classes have 0.67. In 196 of the 262 classes, all test
videos were right for all three seeds (181 for v0.3.0). In seed 2, 230 of the 262 classes
have all test videos right, and 12 classes have an accuracy of 0.50 or lower: 79. Hour (1
video, 0.00), 62. Parent and 72. Wife (0.25), 28. Window, 44. Telephone and 61. Summer
(0.33), and 38. Dress, 40. I, 57. Colour, 65. Woman, 79. Child and 93. young (0.50).

These results do not change the curriculum or the Practice list in
[web/curriculum.md](web/curriculum.md). Those were chosen on validation.

### Limits

All the limits of v0.3.0 (see "Limits" below) still apply. In addition:

- **Uneven frame rates.** At an uneven 5 fps the model loses 5.9 to 7.9 points on
  validation. The browser must send frames at a steady rate.
- **Lower frame rates were checked on validation only**: 340 videos, 1 or 2 for each of
  244 classes, and none for the other 18 classes. The test numbers above are for the full
  frame rate.
- **Browser landmarks were checked on 50 videos only**, all adjectives, in Chrome on a
  laptop with the CPU delegate ([web/parity.md](web/parity.md)).

### Released checkpoint

| | |
|---|---|
| File | `transformer-frame-step6-seed2.pt`, in a zip attached to the GitHub release v0.4.0 |
| SHA-256 | `2109ffc69c0c33a18360d094ebd3b03686a907d24f3f0d58040879c6ba2648e7` |
| Model | `transformer`, hidden size 128, 262 classes, 200 epochs, best epoch 195 |
| ONNX | The ONNX file in [web/onnx.md](web/onnx.md) was exported from this checkpoint |

The checksum is also in `docs/results/v0.4.0/test/released-checkpoint.sha256`.

### Reproduce

Training, from the repository root, on a GPU:

    uv run python scripts/run_experiment.py --model transformer \
      --manifest src/sanket/include.csv --max-frame-step 6 --learning-rate 3e-4 --device cuda

The test split was read once for this model, with this command for each seed N (0, 1 and
2), writing to `docs/results/v0.4.0/test/`. Do not run it again for this model, and do not
use it to choose or tune anything. If you must check a file, write it outside
`docs/results`, as here, so the reported results stay as they are.

    uv run python scripts/evaluate_include50.py --split test \
      --manifest src/sanket/include.csv \
      --checkpoint data/include50/checkpoints/transformer-frame-step6/seedN.pt \
      --output data/include50/results/transformer-frame-step6-seedN-test.json

The rest of this card describes the v0.3.0 model.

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

The Transformer, TCN and ST-GCN all used 3e-4, selected because it gave the
higher seed-0 validation top-1. For the TCN, the seed-0 pilot scored 0.812
with 1e-3 and 0.850 with 3e-4. For the ST-GCN, it scored 0.676 with 1e-3
and 0.753 with 3e-4. The comparisons are documented in pull requests
#134 (Transformer), #135 (TCN) and #136 (ST-GCN). GPU runs are not exactly
repeatable, so a rerun can differ a little.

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
| File | `transformer-seed2.zip` (contains `transformer-seed2.pt`), attached to the GitHub release v0.3.0 |
| SHA-256 (of `transformer-seed2.pt` inside the ZIP) | `0c5f2980090664b53cd2ac413b3223b12ea03d9c16c59cdbf8f0fa61f969ea5d` |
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
